import { lazy, Suspense, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { CallProvider } from './providers/CallProvider';
import { AuthProvider } from './providers/AuthProvider';
import { useRoomStore } from './stores/useRoomStore';
import { LandingPage } from './pages/LandingPage';

// Route-level code splitting for faster initial Landing Page load
const CreateRoomPage = lazy(() => import('./pages/CreateRoomPage').then((m) => ({ default: m.CreateRoomPage })));
const JoinRoomPage = lazy(() => import('./pages/JoinRoomPage').then((m) => ({ default: m.JoinRoomPage })));
const LobbyPage = lazy(() => import('./pages/LobbyPage').then((m) => ({ default: m.LobbyPage })));
const RoomPage = lazy(() => import('./pages/RoomPage').then((m) => ({ default: m.RoomPage })));
const PostCallPage = lazy(() => import('./pages/PostCallPage').then((m) => ({ default: m.PostCallPage })));
// Phase 4.5 Optional Account & Persistence pages (lazy-loaded)
const LoginPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.LoginPage })));
const RegisterPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.RegisterPage })));
const ForgotPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ForgotPasswordPage })));
const ResetPasswordPage = lazy(() => import('./pages/AuthPages').then((m) => ({ default: m.ResetPasswordPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const ProfilePage = lazy(() => import('./pages/ProfilePage').then((m) => ({ default: m.ProfilePage })));
const PeoplePage = lazy(() => import('./pages/PeoplePage').then((m) => ({ default: m.PeoplePage })));
const SpacesPage = lazy(() => import('./pages/SpacesPage').then((m) => ({ default: m.SpacesPage })));
const SpaceDetailPage = lazy(() => import('./pages/SpacesPage').then((m) => ({ default: m.SpaceDetailPage })));
const HistoryPage = lazy(() => import('./pages/HistoryPage').then((m) => ({ default: m.HistoryPage })));

function RouteFallback() {
  return (
    <div className="flex h-full items-center justify-center p-8 text-sm" style={{ color: 'var(--text-muted)' }}>
      Loading Aikya…
    </div>
  );
}

export function App() {
  const theme = useRoomStore((s) => s.theme);
  const reducedMotion = useRoomStore((s) => s.reducedMotion);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.setAttribute('data-reduced-motion', String(reducedMotion));
  }, [reducedMotion]);

  return (
    <BrowserRouter>
      <AuthProvider>
        <CallProvider>
          <Suspense fallback={<RouteFallback />}>
            <Routes>
              <Route path="/" element={<LandingPage />} />
              <Route path="/create" element={<CreateRoomPage />} />
              <Route path="/join" element={<JoinRoomPage />} />
              <Route path="/room/:roomId" element={<LobbyPage />} />
              <Route path="/room/:roomId/live" element={<RoomPage />} />
              <Route path="/post-call/:roomId" element={<PostCallPage />} />
              <Route path="/login" element={<LoginPage />} />
              <Route path="/register" element={<RegisterPage />} />
              <Route path="/forgot-password" element={<ForgotPasswordPage />} />
              <Route path="/reset-password" element={<ResetPasswordPage />} />
              <Route path="/dashboard" element={<DashboardPage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="/people" element={<PeoplePage />} />
              <Route path="/spaces" element={<SpacesPage />} />
              <Route path="/spaces/:spaceId" element={<SpaceDetailPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Suspense>
        </CallProvider>
      </AuthProvider>
    </BrowserRouter>
  );
}
