
const mongoose = require('mongoose');

const videoSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
      index: true
    },

    caption: {
      type: String,
      maxlength: 300,
      default: ''
    },

    // Retained for compatibility with previous AWS videos
    s3Key: {
      type: String
    },

    // Used for locally stored videos
    filename: {
      type: String
    },

    videoUrl: {
      type: String
    },

    status: {
      type: String,
      enum: ['uploading', 'processing', 'ready', 'failed'],
      default: 'uploading'
    },

    likes: [
      {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User'
      }
    ],

    likeCount: {
      type: Number,
      default: 0
    },

    commentCount: {
      type: Number,
      default: 0
    },

    viewCount: {
      type: Number,
      default: 0
    }
  },
  {
    timestamps: true
  }
);

videoSchema.index({ createdAt: -1 });

module.exports =
  mongoose.models.Video ||
  mongoose.model('Video', videoSchema);
