import { Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { REPLAY_INTRO_EVENT } from './OpeningIntro';

export function Footer() {
  const { user, signInWithGoogle, signOutUser } = useAuth();

  return (
    <footer className="mt-24 border-t border-[#373936] bg-[#171717]">
      <div className="mx-auto flex max-w-6xl flex-col gap-8 px-4 py-12 text-xs text-[#A7A29E] sm:flex-row sm:items-end sm:justify-between sm:px-6 lg:px-8">
        <div className="space-y-2.5">
          <p className="font-display text-xl font-extrabold uppercase tracking-[0.16em] text-[#F1EEE8]">
            LEVELED<span className="text-[#BDA36C]">.</span>
          </p>
          <p className="text-xs uppercase tracking-[0.2em] text-[#A7A29E]">
            A record of everything I&apos;ve played.
          </p>
          <p className="pt-1 text-[11px] text-[#7E7B76]">
            Personal gaming archive &amp; review journal. Artwork lookup powered by{' '}
            <a
              href="https://rawg.io/"
              target="_blank"
              rel="noopener noreferrer"
              className="text-[#A7A29E] underline decoration-[#373936] underline-offset-4 hover:text-[#A6B49A] transition-colors"
            >
              RAWG
            </a>
            .
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-x-5 gap-y-2 text-[11px] uppercase tracking-[0.16em]">
          <Link to="/" className="hover:text-[#F1EEE8] transition-colors">
            Home
          </Link>
          <Link to="/journal" className="hover:text-[#F1EEE8] transition-colors">
            Journal
          </Link>
          <Link to="/compare" className="hover:text-[#F1EEE8] transition-colors">
            Compare
          </Link>
          <Link to="/want-to-play" className="hover:text-[#F1EEE8] transition-colors">
            Want to Play
          </Link>
          <Link to="/rankings" className="hover:text-[#F1EEE8] transition-colors">
            Rankings
          </Link>
          <Link to="/stats" className="hover:text-[#F1EEE8] transition-colors">
            Stats
          </Link>
          <span aria-hidden="true" className="text-[#373936]">
            /
          </span>
          <button
            type="button"
            onClick={() => window.dispatchEvent(new Event(REPLAY_INTRO_EVENT))}
            className="hover:text-[#A6B49A] transition-colors cursor-pointer"
          >
            Replay Intro
          </button>
          <span aria-hidden="true" className="text-[#373936]">
            /
          </span>
          {user ? (
            <button
              type="button"
              onClick={() => void signOutUser()}
              className="hover:text-[#F1EEE8] transition-colors cursor-pointer"
            >
              Sign Out
            </button>
          ) : (
            <button
              type="button"
              onClick={() => void signInWithGoogle()}
              className="hover:text-[#A6B49A] transition-colors cursor-pointer"
            >
              Sign In
            </button>
          )}
        </div>
      </div>
    </footer>
  );
}
