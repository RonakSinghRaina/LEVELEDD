import { Suspense, lazy, useEffect, useLayoutEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { MotionConfig } from 'motion/react';
import { ThemeProvider } from './context/ThemeContext';
import { AuthProvider } from './context/AuthContext';
import { ToastProvider } from './context/ToastContext';
import { GamesProvider } from './context/GamesContext';
import { WishlistProvider } from './context/WishlistContext';
import { IntroRevealProvider } from './context/IntroRevealContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { EditorialCursor } from './components/EditorialCursor';
import { OpeningIntro } from './components/OpeningIntro';
import { PageTransition } from './components/PageTransition';
import { SmoothScrollProvider, useSmoothScroll } from './components/SmoothScrollProvider';
import { SvgEffectFilters } from './components/SvgEffectFilters';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';
import { JournalPage } from './pages/JournalPage';
import { WishlistPage } from './pages/WishlistPage';
import { RankingsPage } from './pages/RankingsPage';
import { GameDetailPage } from './pages/GameDetailPage';
import {
  loadComparePage,
  loadStatsPage,
  prefetchPrimaryRoutesOnIdle,
} from './lib/routePrefetch';

const ComparePage = lazy(loadComparePage);
const StatsPage = lazy(loadStatsPage);
const GameEditorModal = lazy(() =>
  import('./components/GameEditorModal').then((m) => ({ default: m.GameEditorModal }))
);
const ImportExportModal = lazy(() =>
  import('./components/ImportExportModal').then((m) => ({ default: m.ImportExportModal }))
);
const ManageContributorsModal = lazy(() =>
  import('./components/ManageContributorsModal').then((m) => ({
    default: m.ManageContributorsModal,
  }))
);
const WishlistEditorModal = lazy(() =>
  import('./components/WishlistEditorModal').then((m) => ({ default: m.WishlistEditorModal }))
);
const MoveToCollectionModal = lazy(() =>
  import('./components/MoveToCollectionModal').then((m) => ({ default: m.MoveToCollectionModal }))
);

function RouteFallback() {
  return (
    <div
      aria-busy="true"
      aria-label="Loading section"
      className="mx-auto min-h-[82vh] max-w-6xl px-4 py-16 sm:px-6 lg:px-8"
    >
      <div className="h-3 w-28 bg-surface/80" />
      <div className="mt-4 h-10 w-64 bg-surface/70" />
      <div className="mt-8 h-px w-full bg-hairline/60" />
    </div>
  );
}

function AppShellContent() {
  const location = useLocation();
  const smoothScroll = useSmoothScroll();

  useEffect(() => prefetchPrimaryRoutesOnIdle(), []);

  useLayoutEffect(() => {
    smoothScroll?.scrollToTopImmediate();
  }, [location.pathname, smoothScroll]);

  return (
    <>
      <SvgEffectFilters />
      <OpeningIntro />
      <EditorialCursor />
      <div className="relative flex min-h-screen flex-col text-ink transition-colors duration-300">
        <AmbientBackdrop />
        <Navbar />
        <main className="relative z-10 flex-1">
          <PageTransition key={location.pathname}>
            <Suspense fallback={<RouteFallback />}>
              <Routes location={location}>
                <Route path="/" element={<HomePage />} />
                <Route path="/journal" element={<JournalPage />} />
                <Route path="/compare" element={<ComparePage />} />
                <Route path="/want-to-play" element={<WishlistPage />} />
                <Route path="/rankings" element={<RankingsPage />} />
                <Route path="/stats" element={<StatsPage />} />
                <Route path="/games/:slug" element={<GameDetailPage />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </PageTransition>
        </main>
        <div className="relative z-10">
          <Footer />
        </div>
        <Suspense fallback={null}>
          <GameEditorModal />
          <ImportExportModal />
          <ManageContributorsModal />
          <WishlistEditorModal />
          <MoveToCollectionModal />
        </Suspense>
        <ToastContainer />
      </div>
    </>
  );
}

function AppShell() {
  return (
    <SmoothScrollProvider>
      <AppShellContent />
    </SmoothScrollProvider>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <ThemeProvider>
        <MotionConfig reducedMotion="user">
          <BrowserRouter>
            <AuthProvider>
              <ToastProvider>
                <GamesProvider>
                  <WishlistProvider>
                    <IntroRevealProvider>
                      <AppShell />
                    </IntroRevealProvider>
                  </WishlistProvider>
                </GamesProvider>
              </ToastProvider>
            </AuthProvider>
          </BrowserRouter>
        </MotionConfig>
      </ThemeProvider>
    </ErrorBoundary>
  );
}
