import { useEffect, useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { uploadImage } from '../utils/upload';
import { compressImage } from '../utils/image-processor';

function ProcessingPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { imageBlob, processingType, sessionId } = location.state || {};

  const [progress, setProgress] = useState(0);
  const [status, setStatus] = useState('이미지 압축 중...');
  const [error, setError] = useState<string>('');

  useEffect(() => {
    if (!imageBlob) {
      navigate('/');
      return;
    }

    processAndUpload();
  }, []);

  const processAndUpload = async () => {
    try {
      // Step 1: Compress image
      setStatus('이미지 압축 중...');
      setProgress(20);

      const compressedBlob = await compressImage(imageBlob);

      // Step 2: Get presigned URL
      setStatus('업로드 준비 중...');
      setProgress(40);

      const apiUrl = import.meta.env.VITE_API_URL || 'http://localhost:3000';
      
      // If no session ID, create one
      let sid = sessionId;
      if (!sid) {
        const sessionResponse = await fetch(`${apiUrl}/api/session/create`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({}),
        });
        const sessionData = await sessionResponse.json();
        sid = sessionData.sessionId;
      }

      // Step 3: Upload to S3
      setStatus('업로드 중...');
      setProgress(60);

      const fileName = `document-${Date.now()}.jpg`;
      await uploadImage(compressedBlob, fileName, sid, (uploadProgress) => {
        setProgress(60 + uploadProgress * 0.3);
      });

      // Step 4: Complete upload and trigger processing
      setStatus(processingType === 'paid' ? 'AI 보정 중...' : 'PDF 변환 중...');
      setProgress(90);

      const completeResponse = await fetch(
        `${apiUrl}/api/session/${sid}/complete`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            fileKey: `temp/${sid}/${Date.now()}-${fileName}`,
            processingType,
          }),
        }
      );

      if (!completeResponse.ok) {
        throw new Error('Upload completion failed');
      }

      // Step 5: Success
      setStatus('완료!');
      setProgress(100);

      // Wait a bit and redirect
      setTimeout(() => {
        navigate('/', { replace: true });
      }, 2000);
    } catch (err) {
      console.error('Upload error:', err);
      setError('업로드 중 오류가 발생했습니다. 다시 시도해주세요.');
    }
  };

  return (
    <div className="page">
      <div style={{ flex: 1, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
        <div className="progress-container" style={{ width: '100%' }}>
          {!error ? (
            <>
              <div className="spinner" />
              <h2 style={{ marginBottom: '16px' }}>처리 중...</h2>
              <div className="progress-bar">
                <div
                  className="progress-fill"
                  style={{ width: `${progress}%` }}
                />
              </div>
              <p className="status-text">{status}</p>
              <p style={{ color: '#999', fontSize: '14px', marginTop: '8px' }}>
                {progress}%
              </p>
            </>
          ) : (
            <>
              <div style={{ fontSize: '48px', marginBottom: '16px' }}>❌</div>
              <h2 style={{ color: '#c33', marginBottom: '16px' }}>오류 발생</h2>
              <p className="error-message">{error}</p>
              <button className="button" onClick={() => navigate('/')}>
                처음으로
              </button>
            </>
          )}
        </div>
      </div>
    </div>
  );
}

export default ProcessingPage;

