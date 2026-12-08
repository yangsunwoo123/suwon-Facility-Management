import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { initStore } from './data/store';
import { ToastHost } from './components/ui';
import LandingPage from './apps/LandingPage';
import UserApp from './apps/UserApp';
import AdminApp from './apps/AdminApp';
import DevApp from './apps/DevApp';
import MiddleAdminApp from './apps/MiddleAdminApp';

initStore();

export default function App() {
  return (
    <BrowserRouter>
      <ToastHost />
      <Routes>
        <Route path="/" element={<LandingPage />} />
        <Route path="/user" element={<UserApp />} />
        <Route path="/admin" element={<AdminApp />} />
        <Route path="/dev" element={<DevApp />} />
        <Route path="/midadmin" element={<MiddleAdminApp />} />
        {/* 1학기 /facility(강의실 대관)는 체육시설 대관과 중복되어 제거 — 사용자 앱으로 보냄 */}
        <Route path="/facility" element={<Navigate to="/user" replace />} />
        <Route path="*" element={<Navigate to="/" replace />} />
      </Routes>
    </BrowserRouter>
  );
}
