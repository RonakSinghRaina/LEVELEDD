import { Suspense, lazy, useEffect } from 'react';
import { BrowserRouter, Navigate, Route, Routes, useLocation } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, MotionConfig } from 'motion/react';
import { AuthProvider } from './context/AuthContext';
import { GamesProvider } from './context/GamesContext';
import { WishlistProvider } from './context/WishlistContext';
import { IntroRevealProvider } from './context/IntroRevealContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { AmbientBackdrop } from './components/AmbientBackdrop';
import { OpeningIntro } from './components/OpeningIntro';
import { PageTransition } from './components/PageTransition';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { ToastContainer } from './components/ToastContainer';
import { HomePage } from './pages/HomePage';

const JournalPage = lazy(() =>
  import('./pages/JournalPage').then((m) => ({ default: m.JournalPage }))
);
const ComparePage = lazy(() =>
  import('./pages/ComparePage').then((m) => ({ default: m.ComparePage }))
);
const WishlistPage = lazy(() =>
  import('./pages/WishlistPage').then((m) => ({ default: m.WishlistPage }))
);
const RankingsPage = lazy(() =>
  import('./pages/RankingsPage').then((m) => ({ default: m.RankingsPage }))
);
const StatsPage = lazy(() =>
  import('./pages/StatsPage').then((m) => ({ default: m.StatsPage }))
);
const GameDetailPage = lazy(() =>
  import('./pages/GameDetailPage').then((m) => ({ default: m.GameDetailPage }))
);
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
    <div className="mx-auto max-w-6xl px-4 py-14 sm:px-6 lg:px-8 space-y-6">
      <div className="skeleton-shimmer h-12 w-64 border border-[#373936]" />
      <div className="skeleton-shimmer h-72 w-full border border-[#373936]" />
    </div>
  );
}

function ScrollToTop() {
  const { pathname } = useLocation();
  useEffect(() => {
    window.scrollTo({ top: 0, behavior: 'instant' as ScrollBehavior });
  }, [pathname]);
  return null;
}

function AppShell() {
  const location = useLocation();

  return (
    <>
      <OpeningIntro />
      <LayoutGroup>
        <div className="relative flex min-h-screen flex-col bg-[#171717] text-[#F1EEE8]">
          <ScrollToTop />
          <AmbientBackdrop />
          <Navbar />
          <main className="relative flex-1">
            <AnimatePresence mode="popLayout" initial={false}>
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
            </AnimatePresence>
          </main>
          <Footer />
          <Suspense fallback={null}>
            <GameEditorModal />
            <ImportExportModal />
            <ManageContributorsModal />
            <WishlistEditorModal />
            <MoveToCollectionModal />
          </Suspense>
          <ToastContainer />
        </div>
      </LayoutGroup>
    </>
  );
}

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <BrowserRouter>
          <AuthProvider>
            <GamesProvider>
              <WishlistProvider>
                <IntroRevealProvider>
                  <AppShell />
                </IntroRevealProvider>
              </WishlistProvider>
            </GamesProvider>
          </AuthProvider>
        </BrowserRouter>
      </MotionConfig>
    </ErrorBoundary>
  );
}
