import { useState } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';

type ProcessingType = 'free' | 'paid';

function PreviewPage() {
  const navigate = useNavigate();
  const location = useLocation();
  const { imageUrl, imageBlob, sessionId } = location.state || {};

  const [processingType, setProcessingType] = useState<ProcessingType>('free');

  if (!imageUrl || !imageBlob) {
    // No image data, redirect to capture
    navigate('/capture');
    return null;
  }

  const handleRetake = () => {
    URL.revokeObjectURL(imageUrl);
    navigate(-1);
  };

  const handleUpload = () => {
    navigate('/processing', {
      state: {
        imageBlob,
        processingType,
        sessionId,
      },
    });
  };

  return (
    <div className="page">
      <div className="header">
        <h1>미리보기</h1>
        <p>촬영한 이미지를 확인하세요</p>
      </div>

      <img
        src={imageUrl}
        alt="Captured document"
        className="preview-image"
      />

      <div className="options-container">
        <div className="option-label">처리 옵션 선택</div>
        <div className="option-group">
          <button
            className={`option-button ${processingType === 'free' ? 'selected' : ''}`}
            onClick={() => setProcessingType('free')}
          >
            <h4>무료</h4>
            <p>기본 PDF 변환</p>
          </button>
          <button
            className={`option-button ${processingType === 'paid' ? 'selected' : ''}`}
            onClick={() => setProcessingType('paid')}
          >
            <h4>프리미엄</h4>
            <p>AI 보정 + 고품질</p>
          </button>
        </div>
      </div>

      <div style={{ marginTop: 'auto' }}>
        <button className="button" onClick={handleUpload}>
          업로드
        </button>
        <button className="button button-secondary" onClick={handleRetake}>
          다시 촬영
        </button>
      </div>
    </div>
  );
}

export default PreviewPage;

