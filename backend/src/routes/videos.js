
const router = require('express').Router();
const multer = require('multer');
const path = require('node:path');
const fs = require('node:fs');
const { randomUUID } = require('node:crypto');

const auth = require('../middleware/auth');
const Video = require('../models/Video');
const Comment = require('../models/Comment');

// ======================================
// 1. LOCAL VIDEO STORAGE CONFIGURATION
// ======================================

const uploadDir = path.join(
  __dirname,
  '../../uploads/videos'
);

fs.mkdirSync(uploadDir, { recursive: true });

// Supported video formats
const allowedTypes = {
  'video/mp4': '.mp4',
  'video/webm': '.webm',
  'video/quicktime': '.mov'
};

// Multer storage configuration
const storage = multer.diskStorage({
  destination: (req, file, cb) => {
    cb(null, uploadDir);
  },

  filename: (req, file, cb) => {
    const extension = allowedTypes[file.mimetype];

    if (!extension) {
      return cb(new Error('Unsupported video format'));
    }

    cb(null, `${randomUUID()}${extension}`);
  }
});

// Multer upload configuration
const upload = multer({
  storage,

  limits: {
    fileSize: 100 * 1024 * 1024
  },

  fileFilter: (req, file, cb) => {
    if (!allowedTypes[file.mimetype]) {
      return cb(
        new Error('Only MP4, WebM and MOV videos are allowed')
      );
    }

    cb(null, true);
  }
});

// ======================================
// 2. UPLOAD VIDEO
// POST /api/videos
// ======================================

router.post(
  '/',
  auth,
  upload.single('video'),
  async (req, res, next) => {
    try {
      if (!req.file) {
        return res.status(400).json({
          message: 'Please select a video'
        });
      }

      const videoUrl =
        `${req.protocol}://${req.get('host')}/uploads/videos/${req.file.filename}`;

      const video = await Video.create({
        owner: req.user.id,
        caption: req.body.caption || '',
        filename: req.file.filename,
        videoUrl,
        status: 'ready'
      });

      res.status(201).json({
        message: 'Video uploaded successfully',
        video
      });

    } catch (err) {
      if (req.file) {
        await fs.promises
          .unlink(req.file.path)
          .catch(() => {});
      }

      next(err);
    }
  }
);

// ======================================
// 3. VIDEO FEED
// GET /api/videos/feed
// ======================================

router.get('/feed', async (req, res, next) => {
  try {
    const query = { status: 'ready' };

    if (req.query.cursor) {
      const cursorDate = new Date(req.query.cursor);

      if (Number.isNaN(cursorDate.getTime())) {
        return res.status(400).json({
          message: 'Invalid pagination cursor'
        });
      }

      query.createdAt = { $lt: cursorDate };
    }

    const videos = await Video.find(query)
      .sort({ createdAt: -1 })
      .limit(10)
      .populate('owner', 'username');

    res.json({
      videos,
      nextCursor: videos.length === 10
        ? videos[videos.length - 1].createdAt
        : null
    });

  } catch (err) {
    next(err);
  }
});

// ======================================
// 4. GET SINGLE VIDEO
// GET /api/videos/:id
// ======================================

router.get('/:id', async (req, res, next) => {
  try {
    const video = await Video.findByIdAndUpdate(
      req.params.id,
      { $inc: { viewCount: 1 } },
      { new: true }
    ).populate('owner', 'username');

    if (!video) {
      return res.status(404).json({
        message: 'Video not found'
      });
    }

    res.json(video);

  } catch (err) {
    next(err);
  }
});

// ======================================
// 5. LIKE / UNLIKE VIDEO
// POST /api/videos/:id/like
// ======================================

router.post('/:id/like', auth, async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);

    if (!video) {
      return res.status(404).json({
        message: 'Video not found'
      });
    }

    const liked = video.likes.some(user =>
      user.equals(req.user.id)
    );

    if (liked) {
      video.likes.pull(req.user.id);
    } else {
      video.likes.push(req.user.id);
    }

    video.likeCount = video.likes.length;

    await video.save();

    res.json({
      liked: !liked,
      likeCount: video.likeCount
    });

  } catch (err) {
    next(err);
  }
});

// ======================================
// 6. GET COMMENTS
// GET /api/videos/:id/comments
// ======================================

router.get('/:id/comments', async (req, res, next) => {
  try {
    const comments = await Comment.find({
      video: req.params.id
    })
      .sort({ createdAt: -1 })
      .limit(50)
      .populate('user', 'username');

    res.json(comments);

  } catch (err) {
    next(err);
  }
});

// ======================================
// 7. ADD COMMENT
// POST /api/videos/:id/comments
// ======================================

router.post('/:id/comments', auth, async (req, res, next) => {
  try {
    const text = req.body.text?.trim();

    if (!text) {
      return res.status(400).json({
        message: 'Comment text required'
      });
    }

    const video = await Video.findById(req.params.id);

    if (!video) {
      return res.status(404).json({
        message: 'Video not found'
      });
    }

    const comment = await Comment.create({
      video: video._id,
      user: req.user.id,
      text
    });

    await Video.findByIdAndUpdate(
      video._id,
      { $inc: { commentCount: 1 } }
    );

    res.status(201).json(comment);

  } catch (err) {
    next(err);
  }
});

// ======================================
// 8. DELETE OWN VIDEO
// DELETE /api/videos/:id
// ======================================

router.delete('/:id', auth, async (req, res, next) => {
  try {
    const video = await Video.findById(req.params.id);

    if (!video) {
      return res.status(404).json({
        message: 'Video not found'
      });
    }

    if (!video.owner.equals(req.user.id)) {
      return res.status(403).json({
        message: 'You cannot delete this video'
      });
    }

    // Delete local video file
    if (video.filename) {
      const filePath = path.join(uploadDir, video.filename);

      try {
        await fs.promises.unlink(filePath);
      } catch (err) {
        if (err.code !== 'ENOENT') {
          throw err;
        }
      }
    }

    await Comment.deleteMany({
      video: video._id
    });

    await video.deleteOne();

    res.json({
      message: 'Video deleted successfully'
    });

  } catch (err) {
    next(err);
  }
});

// ======================================
// 9. MULTER ERROR HANDLING
// ======================================

router.use((err, req, res, next) => {
  if (err instanceof multer.MulterError) {
    const status = err.code === 'LIMIT_FILE_SIZE' ? 413 : 400;

    return res.status(status).json({
      message: err.code === 'LIMIT_FILE_SIZE'
        ? 'Video must be under 100 MB'
        : err.message
    });
  }

  if (err.message?.includes('video format')) {
    return res.status(400).json({
      message: err.message
    });
  }

  next(err);
});

// ======================================
// IMPORTANT: EXPORT ROUTER
// ======================================

module.exports = router;
