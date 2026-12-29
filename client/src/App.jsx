import { Suspense, lazy, useLayoutEffect } from 'react';
import { Navigate, Route, Routes, useLocation, useNavigationType } from 'react-router-dom';
import HomePage from './pages/HomePage';

const ProjectPage = lazy(() => import('./pages/ProjectPage'));
const ActivityPage = lazy(() => import('./pages/ActivityPage'));
const AdminLoginPage = lazy(() => import('./pages/AdminLoginPage'));
const ActivityAdminPage = lazy(() => import('./pages/ActivityAdminPage'));
const ProtectedRoute = lazy(() => import('./components/ProtectedRoute'));

// New pages start at the top, links such as /#contact go to their section, and
// Back returns to where the page was left.
function ScrollPosition() {
  const { pathname, hash, key } = useLocation();
  const arrivedBy = useNavigationType();
  const slot = `scroll:${key}`;

  useLayoutEffect(() => {
    window.history.scrollRestoration = 'manual';
    const left = arrivedBy === 'POP' ? window.sessionStorage.getItem(slot) : null;
    if (left !== null) window.scrollTo({ top: Number(left), behavior: 'instant' });
    else if (!hash) window.scrollTo({ top: 0, behavior: 'instant' });
    else if (pathname === '/') document.getElementById(hash.slice(1))?.scrollIntoView();

    let y = window.scrollY;
    const follow = () => { y = window.scrollY; };
    const remember = () => window.sessionStorage.setItem(slot, String(Math.round(y)));
    window.addEventListener('scroll', follow, { passive: true });
    window.addEventListener('pagehide', remember);
    return () => {
      remember();
      window.removeEventListener('scroll', follow);
      window.removeEventListener('pagehide', remember);
    };
  }, [arrivedBy, hash, pathname, slot]);

  return null;
}

export default function App() {
  return (
    <>
      <Suspense fallback={<div className="waiting" />}>
        <Routes>
          <Route path="/" element={<HomePage />} />
          <Route path="/work/:slug" element={<ProjectPage />} />
          <Route path="/activity" element={<ActivityPage />} />
          <Route path="/admin/login" element={<AdminLoginPage />} />
          <Route path="/admin/activity" element={<ProtectedRoute><ActivityAdminPage /></ProtectedRoute>} />
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </Suspense>
      <ScrollPosition />
    </>
  );
}
