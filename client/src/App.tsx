import React, { Suspense, lazy, useEffect } from "react";
import { BrowserRouter, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { Analytics } from "@vercel/analytics/react";

import { GlobalMotionStyles } from "./design/ui";
import { ErrorBoundary } from "./components/ErrorBoundary";

import LandingPage from "./pages/LandingPage";

import { AuthProvider, useAuth } from "./product/AuthProvider";
import { LoadingGate, useBoot } from "./product/Loading";
import { tracked } from "./product/api";
import { titleFor, applyPageMeta } from "./product/title";
import { NotifyProvider } from "./product/Notify";
import RequireAuth from "./product/RequireAuth";
import { ViewLinks } from "./product/ViewLinks";

import "./product/product.css";
// @ts-ignore
import "./App.css";

const page = <T extends React.ComponentType<any>>(load: () => Promise<{ default: T }>) =>
  lazy(() => tracked(load()));

const AppShell = page(() => import("./product/AppShell"));
const AuthPage = page(() => import("./product/pages/AuthPage"));
const RecordPage = page(() => import("./product/pages/RecordPage"));
const BossPage = page(() => import("./product/pages/BossPage"));
const AscentPage = page(() => import("./product/pages/AscentPage"));
const ExpeditionsPage = page(() => import("./product/pages/ExpeditionsPage"));
const ExpeditionRunPage = page(() => import("./product/pages/ExpeditionRunPage"));
const BossRunPage = page(() => import("./product/pages/BossRunPage"));
const RunPage = page(() => import("./product/pages/RunPage"));
const ProfilePage = page(() => import("./product/pages/ProfilePage"));
const PrivacyPage = page(() => import("./legal/PrivacyPage"));
const TermsPage = page(() => import("./legal/TermsPage"));
const GuardianPage = page(() => import("./legal/GuardianPage"));
const BirthDatePage = page(() => import("./legal/BirthDatePage"));
const NotFoundPage = page(() => import("./legal/NotFoundPage"));

const AppRoutes: React.FC = () => (
  <Routes>
    <Route path="/" element={<LandingPage />} />
    <Route path="/auth" element={<AuthPage />} />
    <Route path="/privacy" element={<PrivacyPage />} />
    <Route path="/terms" element={<TermsPage />} />
    <Route path="/guardian" element={<GuardianPage />} />
    <Route path="/birth-date" element={<BirthDatePage />} />

    <Route path="/app" element={<RequireAuth><AppShell /></RequireAuth>}>
      <Route index element={<RecordPage />} />
      <Route path="ascent" element={<AscentPage />} />
      <Route path="expeditions" element={<ExpeditionsPage />} />
      <Route path="expeditions/:slug" element={<ExpeditionRunPage />} />
      <Route path="bosses" element={<BossPage />} />
      <Route path="bosses/:slug" element={<BossRunPage />} />
      <Route path="run/:slug" element={<RunPage />} />
      <Route path="profile" element={<ProfilePage />} />
    </Route>

    <Route path="/app/challenge/*" element={<Navigate to="/app/ascent" replace />} />
    <Route path="/app/challenges" element={<Navigate to="/app/ascent" replace />} />
    <Route path="/app/explore"    element={<Navigate to="/app" replace />} />
    <Route path="/app/progress"   element={<Navigate to="/app" replace />} />
    <Route path="/app/summit"     element={<Navigate to="/app" replace />} />
    <Route path="/app/settings"   element={<Navigate to="/app/profile" replace />} />
    <Route path="/dashboard"   element={<Navigate to="/app" replace />} />
    <Route path="/games"       element={<Navigate to="/app/expeditions" replace />} />
    <Route path="/expeditions" element={<Navigate to="/app/expeditions" replace />} />
    <Route path="/summits"     element={<Navigate to="/app/bosses" replace />} />
    <Route path="/learn"       element={<Navigate to="/app/ascent" replace />} />
    <Route path="/settings"    element={<Navigate to="/app/profile" replace />} />
    <Route path="/profile"     element={<Navigate to="/app/profile" replace />} />
    <Route path="/analytics"   element={<Navigate to="/app" replace />} />
    <Route path="/login"       element={<Navigate to="/auth" replace />} />
    <Route path="/signup"      element={<Navigate to="/auth?mode=signup" replace />} />

    <Route path="*" element={<NotFoundPage />} />
  </Routes>
);

const Title: React.FC = () => {
  const { pathname } = useLocation();
  useEffect(() => { document.title = titleFor(pathname); applyPageMeta(pathname); }, [pathname]);
  return null;
};

const ScrollReset: React.FC = () => {
  const { pathname, hash } = useLocation();
  useEffect(() => {
    const instant = "instant" as ScrollBehavior;
    if (hash) {
      const target = document.getElementById(decodeURIComponent(hash.slice(1)));
      if (target) { target.scrollIntoView({ behavior: instant }); return; }
    }
    window.scrollTo({ top: 0, left: 0, behavior: instant });
  }, [pathname, hash]);
  return null;
};

const Gate: React.FC = () => {
  const { ready } = useAuth();
  const { pathname } = useLocation();
  const booting = useBoot();
  return <LoadingGate hold={booting || (!ready && pathname.startsWith("/app"))} />;
};

const App: React.FC = () => {
  return (
    <ErrorBoundary>
      <GlobalMotionStyles />
      <BrowserRouter>
        <AuthProvider>
          <NotifyProvider>
            <ErrorBoundary>
              <Suspense fallback={null}>
                <AppRoutes />
              </Suspense>
            </ErrorBoundary>
            <Title />
            <ScrollReset />
            <ViewLinks />
            <Gate />
            <Analytics />
          </NotifyProvider>
        </AuthProvider>
      </BrowserRouter>
    </ErrorBoundary>
  );
};

export default App;
