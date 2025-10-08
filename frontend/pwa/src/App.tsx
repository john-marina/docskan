import { Routes, Route } from 'react-router-dom';
import ScanPage from './pages/ScanPage';
import CapturePage from './pages/CapturePage';
import PreviewPage from './pages/PreviewPage';
import ProcessingPage from './pages/ProcessingPage';
import HomePage from './pages/HomePage';

function App() {
  return (
    <div className="app">
      <Routes>
        <Route path="/" element={<HomePage />} />
        <Route path="/scan" element={<ScanPage />} />
        <Route path="/capture" element={<CapturePage />} />
        <Route path="/preview" element={<PreviewPage />} />
        <Route path="/processing" element={<ProcessingPage />} />
      </Routes>
    </div>
  );
}

export default App;

