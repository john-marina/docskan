import { useNavigate } from 'react-router-dom';

function HomePage() {
  const navigate = useNavigate();

  return (
    <div className="page">
      <div className="header">
        <h1>📸 Docskan</h1>
        <p>모바일에서 문서를 스캔하고 데스크탑으로 바로 전송하세요</p>
      </div>

      <div style={{ flex: 1, display: 'flex', flexDirection: 'column', justifyContent: 'center' }}>
        <div style={{ textAlign: 'center', marginBottom: '32px' }}>
          <div style={{ fontSize: '64px', marginBottom: '24px' }}>📄</div>
          <h2 style={{ marginBottom: '16px' }}>시작하기</h2>
          <p style={{ color: '#666' }}>데스크탑의 QR 코드를 스캔하거나<br />바로 문서 촬영을 시작하세요</p>
        </div>

        <button className="button" onClick={() => navigate('/scan')}>
          QR 코드 스캔
        </button>
        <button className="button button-secondary" onClick={() => navigate('/capture')}>
          바로 촬영하기
        </button>
      </div>

      <div style={{ textAlign: 'center', marginTop: '32px', color: '#999', fontSize: '14px' }}>
        <p>무료: PDF 변환</p>
        <p>프리미엄: AI 보정 + 고품질 PDF</p>
      </div>
    </div>
  );
}

export default HomePage;

