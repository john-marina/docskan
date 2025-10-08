import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Html5Qrcode } from 'html5-qrcode';

function ScanPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const [error, setError] = useState<string>('');
  const [isScanning, setIsScanning] = useState(false);

  useEffect(() => {
    // Check if session ID is already in URL
    const sid = searchParams.get('sid');
    if (sid) {
      // Already have session ID, go to capture
      navigate(`/capture?sid=${sid}`);
      return;
    }

    // Start QR scanner
    startQRScanner();

    return () => {
      // Cleanup
      Html5Qrcode.getCameras().then(() => {
        const scanner = new Html5Qrcode('qr-reader');
        scanner.stop().catch(() => {});
      }).catch(() => {});
    };
  }, [navigate, searchParams]);

  const startQRScanner = async () => {
    try {
      setIsScanning(true);
      const scanner = new Html5Qrcode('qr-reader');

      await scanner.start(
        { facingMode: 'environment' },
        {
          fps: 10,
          qrbox: { width: 250, height: 250 },
        },
        (decodedText) => {
          // QR code detected
          handleQRCodeDetected(decodedText);
          scanner.stop();
        },
        () => {
          // Error callback - ignore
        }
      );
    } catch (err) {
      setError('카메라 접근 권한이 필요합니다.');
      console.error('QR Scanner error:', err);
    }
  };

  const handleQRCodeDetected = (qrData: string) => {
    try {
      // Extract session ID from QR data
      const url = new URL(qrData);
      const sid = url.searchParams.get('sid');

      if (sid) {
        navigate(`/capture?sid=${sid}`);
      } else {
        setError('유효하지 않은 QR 코드입니다.');
      }
    } catch (err) {
      setError('QR 코드를 읽을 수 없습니다.');
    }
  };

  return (
    <div className="page">
      <div className="header">
        <h1>QR 코드 스캔</h1>
        <p>데스크탑에 표시된 QR 코드를 스캔하세요</p>
      </div>

      {error && (
        <div className="error-message">
          {error}
        </div>
      )}

      <div id="qr-reader" style={{
        width: '100%',
        maxWidth: '500px',
        margin: '0 auto',
        borderRadius: '12px',
        overflow: 'hidden',
      }} />

      {!isScanning && !error && (
        <div style={{ textAlign: 'center', marginTop: '24px' }}>
          <div className="spinner" />
          <p>카메라를 초기화하는 중...</p>
        </div>
      )}

      <button
        className="button button-secondary"
        onClick={() => navigate('/')}
        style={{ marginTop: 'auto' }}
      >
        취소
      </button>
    </div>
  );
}

export default ScanPage;

