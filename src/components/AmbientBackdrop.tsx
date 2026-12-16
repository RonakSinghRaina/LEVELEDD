import { useTheme } from '../context/ThemeContext';

export function AmbientBackdrop() {
  const { isDark } = useTheme();

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-canvas transition-colors duration-300"
    >
      {/* Subtle atmospheric sage/botanical mineral vignettes */}
      <div
        className="absolute inset-0 opacity-85"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(143, 161, 132, 0.065), transparent 72%)'
            : 'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(63, 90, 69, 0.055), transparent 72%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-75"
        style={{
          background: isDark
            ? 'radial-gradient(ellipse 60% 45% at 85% 100%, rgba(143, 161, 132, 0.04), transparent 70%)'
            : 'radial-gradient(ellipse 60% 45% at 85% 100%, rgba(125, 94, 31, 0.04), transparent 70%)',
        }}
      />
      {/* Whisper-light static archival film grain */}
      <div
        className={`editorial-grain absolute inset-0 ${
          isDark ? 'opacity-[0.03]' : 'opacity-[0.022]'
        }`}
      />
    </div>
  );
}
