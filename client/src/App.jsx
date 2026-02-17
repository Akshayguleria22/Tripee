import { lazy, Suspense } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';
import { AnimatePresence } from 'framer-motion';
import { ConfigProvider, theme as antTheme } from 'antd';
import { useAuth } from './context/AuthContext';
import { useTheme } from './context/ThemeContext';
import ErrorBoundary from './components/ErrorBoundary';
import Navbar from './components/Navbar';

/* ── lazy-loaded pages ─────────────────────────────────── */
const Landing        = lazy(() => import('./pages/Landing'));
const Home           = lazy(() => import('./pages/Home'));
const Login          = lazy(() => import('./pages/Login'));
const Register       = lazy(() => import('./pages/Register'));
const ForgotPassword = lazy(() => import('./pages/ForgotPassword'));
const ResetPassword  = lazy(() => import('./pages/ResetPassword'));
const Explore        = lazy(() => import('./pages/Explore'));
const Places         = lazy(() => import('./pages/Places'));
const VisualSearch   = lazy(() => import('./pages/VisualSearch'));
const MyTrips        = lazy(() => import('./pages/MyTrips'));
const Favorites      = lazy(() => import('./pages/Favorites'));
const Profile        = lazy(() => import('./pages/Profile'));
const Settings       = lazy(() => import('./pages/Settings'));
const ArtifactDetail = lazy(() => import('./pages/ArtifactDetail'));
const PlaceDetail    = lazy(() => import('./pages/PlaceDetail'));

/* ── route-level spinner (shown while chunk loads) ────── */
const RouteSpinner = () => (
  <div className="flex items-center justify-center min-h-[60vh]">
    <div className="w-10 h-10 rounded-full border-[3px] border-[var(--glass-border)] border-t-[var(--primary)] animate-spin" />
  </div>
);

/* ── Protected Route Component ────────────────────────── */
const ProtectedRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();

  if (loading) return <RouteSpinner />;

  return isAuthenticated ? children : <Navigate to="/login" />;
};

/* ── Public-only route (redirect authenticated users) ───────────── */
const PublicOnlyRoute = ({ children }) => {
  const { isAuthenticated, loading } = useAuth();
  if (loading) return <RouteSpinner />;
  return isAuthenticated ? <Navigate to="/plan" replace /> : children;
};

function App() {
  const { theme: currentTheme } = useTheme();
  const isDark = currentTheme !== 'light';

  return (
    <ConfigProvider
      theme={{
        algorithm: isDark ? antTheme.darkAlgorithm : antTheme.defaultAlgorithm,
        token: {
          colorPrimary: '#6366f1',
          borderRadius: 12,
          fontFamily: "'Poppins', sans-serif",
          colorBgContainer: isDark ? 'rgba(30,41,59,0.65)' : 'rgba(255,255,255,0.7)',
          colorBgElevated: isDark ? '#1e293b' : '#ffffff',
          colorBorder: isDark ? 'rgba(255,255,255,0.12)' : 'rgba(0,0,0,0.08)',
        },
        components: {
          Card: { actionsBg: 'transparent' },
          Modal: { contentBg: isDark ? '#1e293b' : '#ffffff' },
        },
      }}
    >
    <ErrorBoundary>
      <div className="min-h-screen bg-[var(--background)] text-[var(--text)] transition-colors duration-300">
        <Navbar />
        <main className="pt-16">
          <Suspense fallback={<RouteSpinner />}>
            <AnimatePresence mode="wait">
              <Routes>
                <Route path="/" element={<Navigate to="/landing" replace />} />
                <Route path="/landing" element={<Landing />} />
                <Route path="/plan" element={<ProtectedRoute><Home /></ProtectedRoute>} />
                <Route path="/login" element={<PublicOnlyRoute><Login /></PublicOnlyRoute>} />
                <Route path="/register" element={<PublicOnlyRoute><Register /></PublicOnlyRoute>} />
                <Route path="/forgot-password" element={<ForgotPassword />} />
                <Route path="/reset-password" element={<ResetPassword />} />
                <Route path="/explore" element={<Explore />} />
                <Route path="/explore/:id" element={<ArtifactDetail />} />
                <Route path="/places" element={<ProtectedRoute><Places /></ProtectedRoute>} />
                <Route path="/places/:id" element={<PlaceDetail />} />
                <Route path="/visual-search" element={<ProtectedRoute><VisualSearch /></ProtectedRoute>} />
                <Route path="/my-trips" element={<ProtectedRoute><MyTrips /></ProtectedRoute>} />
                <Route path="/favorites" element={<ProtectedRoute><Favorites /></ProtectedRoute>} />
                <Route path="/profile" element={<ProtectedRoute><Profile /></ProtectedRoute>} />
                <Route path="/settings" element={<ProtectedRoute><Settings /></ProtectedRoute>} />
                <Route path="*" element={<Navigate to="/landing" replace />} />
              </Routes>
            </AnimatePresence>
          </Suspense>
        </main>
      </div>
    </ErrorBoundary>
    </ConfigProvider>
  );
}

export default App;
