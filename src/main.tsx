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
import ProjectForm from './pages/ProjectForm';
import ResetPassword from './pages/ResetPassword';
import DesignPage from './pages/design/DesignPage';
import { ProjectProvider } from './lib/project';
import { NeedBrand } from './components/ProjectFlow';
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
        <Route path="/admin" element={<AdminPanel />} />
        <Route path="/reset-password" element={<ResetPassword />} />
        {/* หน้าในโปรเจ็กต์: ยังไม่มีโปรเจ็กต์จะถูกพาไปสร้างก่อน */}
        <Route element={<ProjectProvider />}>
          <Route path="/projects/new" element={<ProjectForm mode="new" />} />
          <Route path="/project" element={<ProjectForm mode="edit" />} />
          <Route path="/dashboard" element={<Dashboard />} />
          <Route path="/design/:page/:n" element={<DesignPage />} />
          <Route path="/knowledge/*" element={<Knowledge />} />
          <Route path="/sites" element={<Sites />} />
          <Route path="/audit" element={<Audit />} />
          <Route path="/articles" element={<Articles />} />
          <Route path="/article/:id" element={<ArticleEditor />} />
          <Route path="/report" element={<Report />} />
          <Route element={<NeedBrand />}>
            <Route path="/campaign/new" element={<CampaignPage />} />
            <Route path="/topical-map" element={<TopicalMap />} />
            <Route path="/keywords" element={<Keywords />} />
            <Route path="/autoblog" element={<Autoblog />} />
          </Route>
        </Route>
        
        {/* Placeholder for missing routes */}
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  </StrictMode>
);
