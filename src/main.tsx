import { StrictMode, Suspense, lazy } from 'react';
import Mascot from '@/components/Mascot';
import { createRoot } from 'react-dom/client';
import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { ProjectProvider } from './lib/project';
import { NeedBrand } from './components/ProjectFlow';
import './index.css';

// แต่ละหน้าโหลดโค้ดของตัวเองตอนเปิดเท่านั้น เปิดเว็บครั้งแรกจึงเร็ว
const AuthPage = lazy(() => import('./pages/AuthPage'));
const Dashboard = lazy(() => import('./pages/Dashboard'));
const CampaignPage = lazy(() => import('./pages/CampaignPage'));
const Sites = lazy(() => import('./pages/Sites'));
const Autoblog = lazy(() => import('./pages/Autoblog'));
const Knowledge = lazy(() => import('./pages/Knowledge'));
const Audit = lazy(() => import('./pages/Audit'));
const Keywords = lazy(() => import('./pages/Keywords'));
const Report = lazy(() => import('./pages/Report'));
const ArticleEditor = lazy(() => import('./pages/ArticleEditor'));
const AdminPanel = lazy(() => import('./pages/AdminPanel'));
const Articles = lazy(() => import('./pages/Articles'));
const TopicalMap = lazy(() => import('./pages/TopicalMap'));
const LandingPage = lazy(() => import('./pages/LandingPage'));
const ProjectForm = lazy(() => import('./pages/ProjectForm'));
const ResetPassword = lazy(() => import('./pages/ResetPassword'));

// หลังอัปเดตเว็บ แท็บที่เปิดค้างจะหาไฟล์เก่าไม่เจอ ให้โหลดหน้าใหม่
window.addEventListener('vite:preloadError', () => window.location.reload());

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <Suspense fallback={<div className="flex min-h-screen items-center justify-center"><div role="status" aria-label="กำลังโหลด"><Mascot pose="run" className="size-28" /></div></div>}>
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
      </Suspense>
    </BrowserRouter>
  </StrictMode>
);
