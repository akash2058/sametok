
import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import api from '../api/client';

const MAX_MB = 100;

export default function Upload() {
  const navigate = useNavigate();

  const [file, setFile] = useState(null);
  const [caption, setCaption] = useState('');
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(false);

  const submit = async (e) => {
    e.preventDefault();

    setError('');
    setStatus('');

    if (!file) {
      setError('Choose a video file');
      return;
    }

    if (file.size > MAX_MB * 1024 * 1024) {
      setError(`File must be under ${MAX_MB} MB`);
      return;
    }

    const allowedTypes = [
      'video/mp4',
      'video/webm',
      'video/quicktime'
    ];

    if (!allowedTypes.includes(file.type)) {
      setError('Only MP4, WebM and MOV videos are supported');
      return;
    }

    try {
      setLoading(true);
      setStatus('Uploading video...');

      // Prepare video and caption
      const formData = new FormData();

      formData.append('video', file);
      formData.append('caption', caption);

      // Send directly to Node.js backend
      // JWT is automatically added by api/client.js
      const { data } = await api.post(
        '/videos',
        formData
      );

      console.log('Video uploaded:', data);

      setStatus('Video uploaded successfully!');

      navigate('/');

    } catch (err) {
      console.error('Video upload error:', err);

      setError(
        err.response?.data?.message ||
        err.message ||
        'Video upload failed'
      );

      setStatus('');

    } finally {
      setLoading(false);
    }
  };

  return (
    <form className="form" onSubmit={submit}>
      <h2>Upload video</h2>

      {error && (
        <p className="error">{error}</p>
      )}

      {status && (
        <p>{status}</p>
      )}

      <input
        type="file"
        accept="video/mp4,video/webm,video/quicktime"
        onChange={(e) => setFile(e.target.files[0] || null)}
        disabled={loading}
      />

      <input
        type="text"
        placeholder="Caption"
        maxLength={300}
        value={caption}
        onChange={(e) => setCaption(e.target.value)}
        disabled={loading}
      />

      <button type="submit" disabled={loading}>
        {loading ? 'Uploading...' : 'Upload'}
      </button>
    </form>
  );
}
