
import { useEffect, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';
import { useAuth } from '../context/AuthContext';

export default function VideoCard({ video }) {
  const ref = useRef(null);
  const { user } = useAuth();
  const navigate = useNavigate();

  const userId = user?.id || user?._id;

  const serverLiked = userId
    ? video.likes?.some(
        like => String(like?._id || like) === String(userId)
      ) ?? false
    : false;

  const [likeOverride, setLikeOverride] = useState(null);
  const [likeLoading, setLikeLoading] = useState(false);
  const [muted, setMuted] = useState(true);

  // Comments
  const [commentsOpen, setCommentsOpen] = useState(false);
  const [comments, setComments] = useState([]);
  const [commentText, setCommentText] = useState('');
  const [commentsLoading, setCommentsLoading] = useState(false);
  const [commentSending, setCommentSending] = useState(false);
  const [commentCount, setCommentCount] = useState(
    video.commentCount || 0
  );

  const [error, setError] = useState('');

  const override =
    likeOverride?.videoId === video._id ? likeOverride : null;

  const liked = override ? override.liked : serverLiked;
  const likes = override
    ? override.likeCount
    : (video.likeCount || 0);

  // Automatic video playback
  useEffect(() => {
    const el = ref.current;

    if (!el) return;

    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          el.play().catch(() => {});
        } else {
          el.pause();
        }
      },
      { threshold: 0.6 }
    );

    observer.observe(el);

    return () => {
      observer.disconnect();
      el.pause();
    };
  }, []);

  // Like / unlike
  const toggleLike = async () => {
    if (!user) {
      navigate('/login');
      return;
    }

    if (likeLoading) return;

    setLikeLoading(true);
    setError('');

    try {
      const { data } = await api.post(
        `/videos/${video._id}/like`
      );

      setLikeOverride({
        videoId: video._id,
        liked: data.liked,
        likeCount: data.likeCount
      });

    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to like video'
      );
    } finally {
      setLikeLoading(false);
    }
  };

  // Sound on/off
  const toggleSound = () => {
    const el = ref.current;

    if (!el) return;

    const nextMuted = !muted;

    el.muted = nextMuted;
    setMuted(nextMuted);

    if (!nextMuted) {
      el.play().catch(() => {});
    }
  };

  // Load comments
  const openComments = async () => {
    if (commentsOpen) {
      setCommentsOpen(false);
      return;
    }

    setCommentsOpen(true);
    setCommentsLoading(true);
    setError('');

    try {
      const { data } = await api.get(
        `/videos/${video._id}/comments`
      );

      setComments(Array.isArray(data) ? data : []);

    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to load comments'
      );
    } finally {
      setCommentsLoading(false);
    }
  };

  // Submit comment
  const submitComment = async (e) => {
    e.preventDefault();

    const text = commentText.trim();

    if (!text) return;

    if (!user) {
      navigate('/login');
      return;
    }

    if (commentSending) return;

    setCommentSending(true);
    setError('');

    try {
      const { data } = await api.post(
        `/videos/${video._id}/comments`,
        { text }
      );

      setComments(prev => [data, ...prev]);
      setCommentCount(prev => prev + 1);
      setCommentText('');

    } catch (err) {
      setError(
        err.response?.data?.message || 'Unable to post comment'
      );
    } finally {
      setCommentSending(false);
    }
  };

  // Share video
  const shareVideo = async () => {
    const shareUrl =
      `${window.location.origin}/video/${video._id}`;

    try {
      if (navigator.share) {
        await navigator.share({
          title: 'Slacktok',
          text: video.caption || 'Check out this video on Slacktok!',
          url: shareUrl
        });
      } else if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(shareUrl);
        alert('Video link copied successfully!');
      } else {
        window.prompt('Copy this video link:', shareUrl);
      }
    } catch (err) {
      if (err.name !== 'AbortError') {
        console.error('Share error:', err);
        setError('Unable to share video');
      }
    }
  };

  return (
    <article className="video-card">

      <video
        ref={ref}
        className="video-player"
        src={video.videoUrl}
        loop
        muted={muted}
        playsInline
        preload="metadata"
      />

      {/* Video information */}
      <div className="video-info">
        <strong className="video-username">
          @{video.owner?.username || 'Unknown'}
        </strong>

        <p className="video-caption">
          {video.caption}
        </p>
      </div>

      {/* Right-side controls */}
      <div className="video-actions">

        <button
          className="video-action"
          onClick={toggleLike}
          disabled={likeLoading}
        >
          <span>{liked ? '❤️' : '🤍'}</span>
          <small>{likes}</small>
        </button>

        <button
          className="video-action"
          onClick={openComments}
        >
          <span>💬</span>
          <small>{commentCount}</small>
        </button>

        <button
          className="video-action"
          onClick={shareVideo}
        >
          <span>↗️</span>
          <small>Share</small>
        </button>

        <button
          className="video-action"
          onClick={toggleSound}
        >
          <span>{muted ? '🔇' : '🔊'}</span>
          <small>{muted ? 'Sound off' : 'Sound on'}</small>
        </button>

      </div>

      {/* Comments panel */}
      {commentsOpen && (
        <div className="comments-panel">

          <div className="comments-header">
            <strong>Comments ({commentCount})</strong>

            <button
              type="button"
              onClick={() => setCommentsOpen(false)}
              aria-label="Close comments"
            >
              ✕
            </button>
          </div>

          <div className="comments-list">

            {commentsLoading && (
              <p>Loading comments...</p>
            )}

            {!commentsLoading && comments.length === 0 && (
              <p className="no-comments">
                No comments yet. Be the first to comment!
              </p>
            )}

            {comments.map(comment => (
              <div
                className="comment-item"
                key={comment._id}
              >
                <strong>
                  @{comment.user?.username || 'User'}
                </strong>

                <p>{comment.text}</p>
              </div>
            ))}

          </div>

          <form
            className="comment-form"
            onSubmit={submitComment}
          >
            <input
              type="text"
              placeholder={
                user ? 'Add a comment...' : 'Log in to comment'
              }
              value={commentText}
              onChange={e => setCommentText(e.target.value)}
              disabled={!user || commentSending}
              maxLength={500}
            />

            <button
              type="submit"
              disabled={!user || commentSending || !commentText.trim()}
            >
              {commentSending ? 'Posting...' : 'Post'}
            </button>
          </form>

          {error && (
            <p className="video-error">{error}</p>
          )}

        </div>
      )}

      {!commentsOpen && error && (
        <p className="video-error">{error}</p>
      )}

    </article>
  );
}
