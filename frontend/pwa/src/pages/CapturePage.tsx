import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';

function CapturePage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [stream, setStream] = useState<MediaStream | null>(null);
  const [error, setError] = useState<string>('');

  useEffect(() => {
    startCamera();

    return () => {
      if (stream) {
        stream.getTracks().forEach(track => track.stop());
      }
    };
  }, []);

  const startCamera = async () => {
    try {
      const mediaStream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1920 },
          height: { ideal: 1080 },
        },
      });

      setStream(mediaStream);

      if (videoRef.current) {
        videoRef.current.srcObject = mediaStream;
      }
    } catch (err) {
      setError('카메라 접근 권한이 필요합니다.');
      console.error('Camera error:', err);
    }
  };

  const capturePhoto = () => {
    if (!videoRef.current || !canvasRef.current) return;

    const video = videoRef.current;
    const canvas = canvasRef.current;

    // Set canvas dimensions to video dimensions
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;

    // Draw video frame to canvas
    const ctx = canvas.getContext('2d');
    if (ctx) {
      ctx.drawImage(video, 0, 0, canvas.width, canvas.height);

      // Convert canvas to blob
      canvas.toBlob((blob) => {
        if (blob) {
          // Store image and navigate to preview
          const imageUrl = URL.createObjectURL(blob);
          const sid = searchParams.get('sid');
          
          // Pass image data to preview page via state
          navigate('/preview', {
            state: {
              imageUrl,
              imageBlob: blob,
              sessionId: sid,
            },
          });
        }
      }, 'image/jpeg', 0.95);
    }
  };

  return (
    <div className="page" style={{ padding: 0 }}>
      {error && (
        <div className="error-message" style={{ margin: '20px' }}>
          {error}
        </div>
      )}

      <div className="camera-container" style={{ margin: 0, borderRadius: 0, height: '100vh' }}>
        <video
          ref={videoRef}
          autoPlay
          playsInline
          muted
        />
        <canvas ref={canvasRef} style={{ display: 'none' }} />

        <div className="camera-overlay" />

        <button
          className="capture-button"
          onClick={capturePhoto}
          disabled={!stream}
        />

        <button
          className="button button-secondary"
          onClick={() => navigate('/')}
          style={{
            position: 'absolute',
            top: '20px',
            left: '20px',
            right: '20px',
            width: 'auto',
            margin: 0,
          }}
        >
          취소
        </button>
      </div>
    </div>
  );
}

export default CapturePage;

