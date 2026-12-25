import { lazy, Suspense } from "react";
import { BrowserRouter as Router, Routes, Route, Navigate, useLocation } from "react-router-dom";
import { useTranslation } from "react-i18next";
import Navigation from "./components/Navigation";
import Typing from "./pages/Typing";
import { Button } from "./components/ui/button";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { ToastProvider } from "./components/Toaster";
import "./App.css";

const Models = lazy(() => import("./pages/Models"));
const ModelDetail = lazy(() => import("./pages/ModelDetail"));
const MechGame = lazy(() => import("./pages/MechGame"));
const Leaderboard = lazy(() => import("./pages/Leaderboard"));

function PageLoadError() {
  const { t } = useTranslation();
  return (
    <div role="alert" className="flex flex-col items-center gap-4 px-4 py-24 text-center">
      <p className="text-muted-foreground">{t("common.loadFailed")}</p>
      <Button variant="outline" onClick={() => window.location.reload()}>{t("common.reload")}</Button>
    </div>
  );
}

function PageLoading() {
  const { t } = useTranslation();
  return <p role="status" className="py-24 text-center text-sm text-muted-foreground">{t("common.loading")}</p>;
}

function AppRoutes() {
  const { pathname } = useLocation();
  return (
    <ErrorBoundary resetKey={pathname} fallback={<PageLoadError />}>
      <Suspense fallback={<PageLoading />}>
        <Routes>
          <Route path="/" element={<Typing />} />
          <Route path="/typing" element={<Navigate to="/" replace />} />
          <Route path="/models" element={<Models />} />
          <Route path="/model/detail" element={<ModelDetail />} />
          <Route path="/mech-game" element={<MechGame />} />
          <Route path="/ranking" element={<Leaderboard />} />
        </Routes>
      </Suspense>
    </ErrorBoundary>
  );
}

function App() {
  return (
    <ToastProvider>
      <Router>
        <div className="app">
          <Navigation />
          <main className="main-content">
            <AppRoutes />
          </main>
        </div>
      </Router>
    </ToastProvider>
  );
}

export default App;
