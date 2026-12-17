import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import AuthPage from './pages/AuthPage';
import Dashboard from './pages/Dashboard';
import CampaignPage from './pages/CampaignPage';
import Sites from './pages/Sites';
import Autoblog from './pages/Autoblog';
import Knowledge from './pages/Knowledge';
import Audit from './pages/Audit';
import Keywords from './pages/Keywords';
import Report from './pages/Report';
import ArticleEditor from './pages/ArticleEditor';
import AdminPanel from './pages/AdminPanel';
import Articles from './pages/Articles';
import TopicalMap from './pages/TopicalMap';
import LandingPage from './pages/LandingPage';
import './index.css';

import mermaid from 'mermaid';

// Initialize mermaid globally to disable auto-start, preventing crashes on other pages
mermaid.initialize({ startOnLoad: false });

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/login" element={<AuthPage />} />
        <Route path="/dashboard" element={<Dashboard />} />
        <Route path="/campaign/new" element={<CampaignPage />} />
        <Route path="/article/:id" element={<ArticleEditor />} />
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/articles" element={<Articles />} />
        <Route path="/sites" element={<Sites />} />
        <Route path="/autoblog" element={<Autoblog />} />
        <Route path="/knowledge" element={<Knowledge />} />
        <Route path="/audit" element={<Audit />} />
        <Route path="/keywords" element={<Keywords />} />
        <Route path="/report" element={<Report />} />
        <Route path="/topical-map" element={<TopicalMap />} />
        
        {/* Placeholder for missing routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
