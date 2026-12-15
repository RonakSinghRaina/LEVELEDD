import { useEffect } from 'react';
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
import { GameEditorModal } from './components/GameEditorModal';
import { ImportExportModal } from './components/ImportExportModal';
import { ManageContributorsModal } from './components/ManageContributorsModal';
import { WishlistEditorModal } from './components/WishlistEditorModal';
import { MoveToCollectionModal } from './components/MoveToCollectionModal';
import { HomePage } from './pages/HomePage';
import { JournalPage } from './pages/JournalPage';
import { ComparePage } from './pages/ComparePage';
import { WishlistPage } from './pages/WishlistPage';
import { RankingsPage } from './pages/RankingsPage';
import { StatsPage } from './pages/StatsPage';
import { GameDetailPage } from './pages/GameDetailPage';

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
              </PageTransition>
            </AnimatePresence>
          </main>
          <Footer />
          <GameEditorModal />
          <ImportExportModal />
          <ManageContributorsModal />
          <WishlistEditorModal />
          <MoveToCollectionModal />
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
