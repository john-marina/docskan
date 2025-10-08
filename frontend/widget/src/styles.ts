export const WIDGET_STYLES = `
  #docskan-button {
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    color: white;
    border: none;
    padding: 12px 24px;
    font-size: 16px;
    font-weight: 600;
    border-radius: 8px;
    cursor: pointer;
    transition: transform 0.2s, box-shadow 0.2s;
    box-shadow: 0 4px 6px rgba(0, 0, 0, 0.1);
  }

  #docskan-button:hover {
    transform: translateY(-2px);
    box-shadow: 0 6px 12px rgba(0, 0, 0, 0.15);
  }

  #docskan-button:active {
    transform: translateY(0);
  }

  .docskan-modal {
    position: fixed;
    top: 0;
    left: 0;
    width: 100%;
    height: 100%;
    background: rgba(0, 0, 0, 0.5);
    display: flex;
    align-items: center;
    justify-content: center;
    z-index: 10000;
    backdrop-filter: blur(4px);
  }

  .docskan-modal-content {
    background: white;
    border-radius: 16px;
    padding: 32px;
    max-width: 400px;
    width: 90%;
    box-shadow: 0 20px 60px rgba(0, 0, 0, 0.3);
    animation: modalSlideIn 0.3s ease-out;
  }

  @keyframes modalSlideIn {
    from {
      opacity: 0;
      transform: translateY(-20px);
    }
    to {
      opacity: 1;
      transform: translateY(0);
    }
  }

  .docskan-modal.dark .docskan-modal-content {
    background: #1a1a1a;
    color: white;
  }

  .docskan-modal-header {
    display: flex;
    justify-content: space-between;
    align-items: center;
    margin-bottom: 24px;
  }

  .docskan-modal-header h3 {
    margin: 0;
    font-size: 24px;
    font-weight: 700;
  }

  .docskan-close {
    background: none;
    border: none;
    font-size: 32px;
    cursor: pointer;
    color: #666;
    line-height: 1;
    padding: 0;
    width: 32px;
    height: 32px;
    display: flex;
    align-items: center;
    justify-content: center;
    border-radius: 50%;
    transition: background 0.2s;
  }

  .docskan-close:hover {
    background: rgba(0, 0, 0, 0.05);
  }

  .docskan-modal.dark .docskan-close {
    color: #ccc;
  }

  .docskan-modal.dark .docskan-close:hover {
    background: rgba(255, 255, 255, 0.1);
  }

  .docskan-modal-body {
    text-align: center;
  }

  #docskan-qr-code {
    display: flex;
    justify-content: center;
    margin-bottom: 16px;
  }

  #docskan-qr-code canvas {
    border-radius: 8px;
    border: 4px solid #f0f0f0;
  }

  .docskan-modal.dark #docskan-qr-code canvas {
    border-color: #333;
  }

  .docskan-instructions {
    color: #666;
    font-size: 14px;
    margin: 16px 0;
  }

  .docskan-modal.dark .docskan-instructions {
    color: #aaa;
  }

  .docskan-progress {
    margin-top: 24px;
  }

  .docskan-progress-bar {
    width: 100%;
    height: 8px;
    background: #f0f0f0;
    border-radius: 4px;
    overflow: hidden;
    margin-bottom: 12px;
  }

  .docskan-modal.dark .docskan-progress-bar {
    background: #333;
  }

  .docskan-progress-fill {
    height: 100%;
    background: linear-gradient(135deg, #667eea 0%, #764ba2 100%);
    transition: width 0.3s ease;
    border-radius: 4px;
  }

  .docskan-status {
    font-size: 14px;
    color: #666;
    font-weight: 500;
  }

  .docskan-modal.dark .docskan-status {
    color: #aaa;
  }
`;

