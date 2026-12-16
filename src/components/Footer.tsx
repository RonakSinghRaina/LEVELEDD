import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useTheme } from '../context/ThemeContext';
import { REPLAY_INTRO_EVENT } from './OpeningIntro';

export function Footer() {
  const { user, signInWithGoogle, signOutUser } = useAuth();
  const { isDark, toggleTheme } = useTheme();

  return (
    <footer className="mt-24 border-t border-hairline bg-canvas/85 backdrop-blur-sm transition-colors duration-300">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 text-xs text-ink-muted sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
        <div className="space-y-2.5">
          <p className="font-display text-xl font-extrabold uppercase tracking-[0.16em] text-ink">
            LEVELED<span className="text-accent">.</span>
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-ink-muted">
            A record of everything I&apos;ve played.
          </p>
          <p className="pt-1 text-[11px] text-ink-subtle">
            Personal gaming archive &amp; review journal. Artwork lookup powered by{' '}
            <a
              href="https://rawg.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-ink-muted underline decoration-hairline underline-offset-4 hover:text-accent transition-colors"
            >
              RAWG
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] uppercase tracking-[0.16em]">
          <Link to="/" className="hover:text-ink transition-colors">
            Home
          </Link>
          <Link to="/journal" className="hover:text-ink transition-colors">
            Journal
          </Link>
          <Link to="/compare" className="hover:text-ink transition-colors">
            Compare
          </Link>
          <Link to="/want-to-play" className="hover:text-ink transition-colors">
            Want to Play
          </Link>
          <Link to="/rankings" className="hover:text-ink transition-colors">
            Rankings
          </Link>
          <Link to="/stats" className="hover:text-ink transition-colors">
            Stats
          </Link>
          <span aria-hidden="true" className="text-hairline">
            /
          </span>
          <button
            type="button"
            onClick={(e) => toggleTheme({ clientX: e.clientX, clientY: e.clientY })}
            className="hover:text-accent transition-colors cursor-pointer"
          >
            {isDark ? 'Light Mode' : 'Dark Mode'}
          </button>
          <span aria-hidden="true" className="text-hairline">
            /
          </span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(REPLAY_INTRO_EVENT))}
            className="hover:text-accent transition-colors cursor-pointer"
          >
            Replay Intro
          </button>
          <span aria-hidden="true" className="text-hairline">
            /
          </span>
          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="hover:text-ink transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="hover:text-accent transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
