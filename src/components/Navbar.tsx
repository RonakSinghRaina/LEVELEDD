import { useState } from 'react';
import { Link, NavLink } from 'react-router-dom';
import { AnimatePresence, LayoutGroup, motion, useMotionValueEvent, useScroll } from 'motion/react';
import {
  BookmarkPlus,
  Database,
  Download,
  History,
  Loader2,
  LogIn,
  LogOut,
  Menu,
  Plus,
  Trash2,
  Users,
  X,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useGames } from '../context/GamesContext';
import { useWishlist } from '../context/WishlistContext';
import { useIntroReveal } from '../context/IntroRevealContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { EASE_EDITORIAL, SPRING_NAV_INDICATOR } from '../lib/motion';
import { prefetchRoute } from '../lib/routePrefetch';

const NAV_ITEMS = [
  { to: '/', label: 'Home', end: true },
  { to: '/journal', label: 'Journal', end: false },
  { to: '/compare', label: 'Compare', end: false },
  { to: '/want-to-play', label: 'Want to Play', end: false },
  { to: '/rankings', label: 'Rankings', end: false },
  { to: '/stats', label: 'Stats', end: false },
];

export function Navbar() {
  const {
    user,
    isOwner,
    isContributor,
    canContribute,
    authorDisplayName,
    signingIn,
    signInWithGoogle,
    signOutUser,
    authError,
    authNotice,
    clearAuthMessages,
  } = useAuth();
  const {
    openAddGame,
    setImportExportOpen,
    openManageContributors,
    hasSampleEntries,
    unsyncedCuratedCount,
    isUsingPreviewSamples,
    firestoreGames,
    seedSamplesToDb,
    syncCuratedGamesToDb,
    removeAllSamples,
  } = useGames();
  const { openAddWishlist } = useWishlist();
  const { revealStage } = useIntroReveal();
  const { prefersReducedMotion } = useMotionPreferences();
  const { scrollY } = useScroll();

  const [scrolled, setScrolled] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [confirmClearSamples, setConfirmClearSamples] = useState(false);
  const [busyAction, setBusyAction] = useState(false);
  const [hoveredNav, setHoveredNav] = useState<string | null>(null);

  useMotionValueEvent(scrollY, 'change', (latest) => {
    const next = latest > 24;
    if (next !== scrolled) setScrolled(next);
  });

  const handleSeedSamples = async () => {
    setBusyAction(true);
    try {
      await seedSamplesToDb();
    } finally {
      setBusyAction(false);
    }
  };

  const handleSyncCurated = async () => {
    setBusyAction(true);
    try {
      await syncCuratedGamesToDb();
    } finally {
      setBusyAction(false);
    }
  };

  const handleClearSamples = async () => {
    setBusyAction(true);
    try {
      await removeAllSamples();
      setConfirmClearSamples(false);
    } finally {
      setBusyAction(false);
    }
  };

  const navRevealHidden = !prefersReducedMotion && revealStage === 'intro';

  return (
    <>
      <motion.header
        initial={false}
        animate={
          navRevealHidden
            ? { opacity: 0, y: -10 }
            : { opacity: 1, y: 0 }
        }
        transition={{
          duration: prefersReducedMotion ? 0 : 0.42,
          delay: revealStage === 'revealing' ? 0.04 : 0,
          ease: EASE_EDITORIAL,
        }}
        className={`sticky top-0 z-40 ${scrolled ? 'glass-nav-scrolled' : 'glass-nav'}`}
      >
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between gap-4 px-4 sm:px-6 lg:px-8">
          {/* Editorial Wordmark with sparse Antique Gold period */}
          <Link
            to="/"
            className="font-display text-lg font-extrabold uppercase tracking-[0.14em] text-[#F1EEE8] hover:text-[#A4B59A] transition-colors whitespace-nowrap shrink-0"
          >
            LEVELED<span className="text-[#BDA36C]">.</span>
          </Link>

          {/* Primary 6-Section Minimalist Navigation */}
          <LayoutGroup id="navbar-primary-links">
            <nav
              aria-label="Primary navigation"
              onMouseLeave={() => setHoveredNav(null)}
              className="hidden lg:flex items-center gap-6 text-[11px] font-medium uppercase tracking-[0.18em]"
            >
              {NAV_ITEMS.map((item) => (
                <NavLink
                  key={item.to}
                  to={item.to}
                  end={item.end}
                  onMouseEnter={() => {
                    setHoveredNav(item.to);
                    prefetchRoute(item.to);
                  }}
                  onFocus={() => prefetchRoute(item.to)}
                  className={({ isActive }) =>
                    `relative py-2 whitespace-nowrap shrink-0 transition-colors duration-200 ${
                      isActive
                        ? 'text-[#A4B59A]'
                        : 'text-[#A7A29E] hover:text-[#F1EEE8]'
                    }`
                  }
                >
                  {({ isActive }) => (
                    <>
                      <span className="relative z-10">{item.label}</span>
                      {!isActive && hoveredNav === item.to && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'navbar-hover-indicator'}
                          transition={SPRING_NAV_INDICATOR}
                          aria-hidden="true"
                          className="absolute right-0 bottom-0 left-0 h-px bg-[#F1EEE8]/30"
                        />
                      )}
                      {isActive && (
                        <motion.span
                          layoutId={prefersReducedMotion ? undefined : 'navbar-active-indicator'}
                          transition={SPRING_NAV_INDICATOR}
                          aria-hidden="true"
                          className="absolute right-0 bottom-0 left-0 h-[1.5px] bg-[#8FA184]"
                        />
                      )}
                    </>
                  )}
                </NavLink>
              ))}
            </nav>
          </LayoutGroup>

          {/* Right Action */}
          <div className="hidden lg:flex items-center shrink-0">
            {canContribute ? (
              <button
                type="button"
                onClick={openAddGame}
                className="btn-tactile inline-flex items-center gap-1.5 bg-[#8FA184] px-3.5 py-2 text-[11px] font-semibold uppercase tracking-[0.14em] text-[#171717] hover:bg-[#A4B59A] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Add Review</span>
              </button>
            ) : user ? (
              <button
                type="button"
                onClick={() => void signOutUser()}
                className="btn-tactile inline-flex items-center gap-1.5 border border-[#373936] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#F1EEE8] whitespace-nowrap shrink-0 cursor-pointer"
              >
                <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Sign Out</span>
              </button>
            ) : (
              <button
                type="button"
                onClick={() => void signInWithGoogle()}
                disabled={signingIn}
                className="btn-tactile inline-flex items-center gap-1.5 border border-[#373936] px-3 py-1.5 text-[11px] font-medium uppercase tracking-[0.14em] text-[#A7A29E] hover:border-[#8FA184] hover:text-[#F1EEE8] whitespace-nowrap shrink-0 cursor-pointer disabled:opacity-50"
              >
                {signingIn ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin text-[#8FA184]" aria-hidden="true" />
                ) : (
                  <LogIn className="h-3.5 w-3.5" aria-hidden="true" />
                )}
                <span>{signingIn ? 'Signing in...' : 'Sign In'}</span>
              </button>
            )}
          </div>

          {/* Compact Menu Trigger for Tablet & Mobile */}
          <button
            type="button"
            onClick={() => setMobileMenuOpen((v) => !v)}
            aria-label={mobileMenuOpen ? 'Close navigation menu' : 'Open navigation menu'}
            aria-expanded={mobileMenuOpen}
            className="btn-tactile flex lg:hidden h-10 items-center gap-2 border border-[#373936] px-3 text-[10px] font-medium uppercase tracking-[0.2em] text-[#F1EEE8] hover:border-[#8FA184] cursor-pointer"
          >
            <span>{mobileMenuOpen ? 'Close' : 'Menu'}</span>
            {mobileMenuOpen ? <X className="h-4 w-4" /> : <Menu className="h-4 w-4" />}
          </button>
        </div>

        {/* Mobile / Tablet Navigation Drawer */}
        <AnimatePresence>
          {mobileMenuOpen && (
            <motion.div
              initial={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={prefersReducedMotion ? { opacity: 0 } : { opacity: 0, y: -8 }}
              transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
              className="lg:hidden border-t border-[#373936] bg-[#171717] px-4 py-5 space-y-4"
            >
              <nav aria-label="Mobile navigation" className="grid grid-cols-2 gap-1.5 sm:grid-cols-3">
                {NAV_ITEMS.map((item) => (
                  <NavLink
                    key={item.to}
                    to={item.to}
                    end={item.end}
                    onTouchStart={() => prefetchRoute(item.to)}
                    onFocus={() => prefetchRoute(item.to)}
                    onClick={() => setMobileMenuOpen(false)}
                    className={({ isActive }) =>
                      `flex min-h-[44px] items-center border px-3.5 text-xs font-medium uppercase tracking-[0.16em] transition-colors ${
                        isActive
                          ? 'border-[#8FA184] bg-[#8FA184]/14 text-[#A4B59A]'
                          : 'border-[#373936] text-[#A7A29E] hover:border-[#8FA184]/50 hover:text-[#F1EEE8]'
                      }`
                    }
                  >
                    {item.label}
                  </NavLink>
                ))}
              </nav>

              <div className="border-t border-[#373936] pt-4 flex flex-col gap-2">
                {isOwner ? (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openAddGame();
                        }}
                        className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#8FA184] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Played Game</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openAddWishlist();
                        }}
                        className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#373936] px-4 text-xs font-medium uppercase tracking-[0.14em] text-[#F1EEE8]"
                      >
                        <BookmarkPlus className="h-4 w-4" />
                        <span>Add to Wishlist</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openManageContributors('contributors');
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#F1EEE8]"
                      >
                        <Users className="h-3.5 w-3.5 text-[#8FA184]" />
                        <span>Contributors</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openManageContributors('activity');
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#A7A29E]"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>Activity</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setImportExportOpen(true);
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#A7A29E]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Import / Export</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          void signOutUser();
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#A7A29E]"
                      >
                        <LogOut className="h-3.5 w-3.5" />
                        <span>Sign Out</span>
                      </button>
                    </div>
                  </>
                ) : isContributor ? (
                  <>
                    <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openAddGame();
                        }}
                        className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 bg-[#8FA184] px-4 text-xs font-semibold uppercase tracking-[0.14em] text-[#171717]"
                      >
                        <Plus className="h-4 w-4" />
                        <span>Add Game Review</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openAddWishlist();
                        }}
                        className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#373936] px-4 text-xs font-medium uppercase tracking-[0.14em] text-[#F1EEE8]"
                      >
                        <BookmarkPlus className="h-4 w-4" />
                        <span>Add to Wishlist</span>
                      </button>
                    </div>
                    <div className="grid grid-cols-2 gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          openManageContributors('activity');
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#A7A29E]"
                      >
                        <History className="h-3.5 w-3.5" />
                        <span>Activity</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setMobileMenuOpen(false);
                          setImportExportOpen(true);
                        }}
                        className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] px-3 text-xs text-[#A7A29E]"
                      >
                        <Download className="h-3.5 w-3.5" />
                        <span>Import / Export</span>
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => {
                        setMobileMenuOpen(false);
                        void signOutUser();
                      }}
                      className="btn-tactile flex min-h-[42px] w-full items-center justify-center gap-2 border border-[#373936] text-xs uppercase tracking-[0.14em] text-[#A7A29E]"
                    >
                      <LogOut className="h-4 w-4" />
                      <span>Sign Out ({authorDisplayName})</span>
                    </button>
                  </>
                ) : user ? (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signOutUser();
                    }}
                    className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#373936] text-xs uppercase tracking-[0.14em] text-[#A7A29E]"
                  >
                    <LogOut className="h-4 w-4" />
                    <span>Sign Out</span>
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => {
                      setMobileMenuOpen(false);
                      void signInWithGoogle();
                    }}
                    disabled={signingIn}
                    className="btn-tactile flex min-h-[44px] w-full items-center justify-center gap-2 border border-[#373936] text-xs font-medium uppercase tracking-[0.14em] text-[#F1EEE8]"
                  >
                    {signingIn ? (
                      <Loader2 className="h-4 w-4 animate-spin text-[#8FA184]" />
                    ) : (
                      <LogIn className="h-4 w-4" />
                    )}
                    <span>{signingIn ? 'Signing in...' : 'Sign In'}</span>
                  </button>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </motion.header>

      {/* Separate Owner Workspace Strip (Rendered strictly when verified owner is signed in) */}
      <AnimatePresence>
        {isOwner && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="border-b border-[#373936] bg-[#1B1C1A]"
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-[11px] sm:px-6 lg:px-8">
              <span className="font-mono uppercase tracking-[0.18em] text-[#8FA184]">
                Owner Studio
              </span>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={openAddWishlist}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#F1EEE8] hover:text-[#A4B59A] cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add to Wishlist</span>
                </button>

                {unsyncedCuratedCount > 0 && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleSyncCurated()}
                    className="btn-tactile inline-flex items-center gap-1.5 text-[#8FA184] hover:text-[#C8D0C1] cursor-pointer disabled:opacity-50"
                  >
                    {busyAction ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      Save {unsyncedCuratedCount} New {unsyncedCuratedCount === 1 ? 'Game' : 'Games'} to Firestore
                    </span>
                  </button>
                )}

                {isUsingPreviewSamples && firestoreGames.length === 0 && (
                  <button
                    type="button"
                    disabled={busyAction}
                    onClick={() => void handleSeedSamples()}
                    className="btn-tactile inline-flex items-center gap-1.5 text-[#8FA184] hover:text-[#C8D0C1] cursor-pointer disabled:opacity-50"
                  >
                    {busyAction ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" aria-hidden="true" />
                    ) : (
                      <Database className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>Save Samples to Firestore</span>
                  </button>
                )}

                {hasSampleEntries && !confirmClearSamples && (
                  <button
                    type="button"
                    onClick={() => setConfirmClearSamples(true)}
                    className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-rose-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Remove Samples</span>
                  </button>
                )}

                {confirmClearSamples && (
                  <div className="inline-flex items-center gap-2 border border-rose-500/35 bg-rose-950/40 px-2.5 py-0.5">
                    <span className="text-rose-200">Delete samples?</span>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => void handleClearSamples()}
                      className="font-semibold text-rose-300 hover:text-rose-100 cursor-pointer"
                    >
                      Confirm
                    </button>
                    <button
                      type="button"
                      disabled={busyAction}
                      onClick={() => setConfirmClearSamples(false)}
                      className="text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                    >
                      Cancel
                    </button>
                  </div>
                )}

                <button
                  type="button"
                  onClick={() => openManageContributors('contributors')}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#F1EEE8] hover:text-[#A4B59A] cursor-pointer"
                >
                  <Users className="h-3.5 w-3.5 text-[#8FA184]" aria-hidden="true" />
                  <span>Manage Contributors</span>
                </button>

                <button
                  type="button"
                  onClick={() => openManageContributors('activity')}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Activity</span>
                </button>

                <button
                  type="button"
                  onClick={() => setImportExportOpen(true)}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import / Export</span>
                </button>

                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Contributor Workspace Strip (Full studio tools except managing invites or editing others' reviews) */}
      <AnimatePresence>
        {isContributor && (
          <motion.div
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.2, ease: EASE_EDITORIAL }}
            className="border-b border-[#373936] bg-[#1B1C1A]"
          >
            <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-2 text-[11px] sm:px-6 lg:px-8">
              <div className="flex items-center gap-2.5">
                <span className="font-mono uppercase tracking-[0.18em] text-[#8FA184]">
                  Contributor
                </span>
                <span aria-hidden="true" className="text-[#373936]">/</span>
                <span className="text-[#F1EEE8] font-medium">{authorDisplayName}</span>
              </div>
              <div className="flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={openAddWishlist}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#F1EEE8] hover:text-[#A4B59A] cursor-pointer"
                >
                  <BookmarkPlus className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Add to Wishlist</span>
                </button>
                <button
                  type="button"
                  onClick={() => openManageContributors('activity')}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <History className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Activity</span>
                </button>
                <button
                  type="button"
                  onClick={() => setImportExportOpen(true)}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <Download className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Import / Export</span>
                </button>
                <button
                  type="button"
                  onClick={() => void signOutUser()}
                  className="btn-tactile inline-flex items-center gap-1.5 text-[#A7A29E] hover:text-[#F1EEE8] cursor-pointer"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Sign Out</span>
                </button>
              </div>
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Auth Feedback Strip */}
      <AnimatePresence>
        {(authError || authNotice) && (
          <motion.div
            role="alert"
            initial={{ opacity: 0, y: -4 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -4 }}
            transition={{ duration: 0.18, ease: EASE_EDITORIAL }}
            className={`border-b px-4 py-2.5 text-xs ${
              authError
                ? 'border-rose-500/35 bg-rose-950/40 text-rose-200'
                : 'border-[#8FA184]/35 bg-[#20211F] text-[#A4B59A]'
            }`}
          >
            <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 sm:px-2 lg:px-4">
              <span>{authError || authNotice}</span>
              <button
                type="button"
                onClick={clearAuthMessages}
                aria-label="Dismiss notice"
                className="text-current opacity-70 hover:opacity-100 cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
