export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#171717]"
    >
      {/* Subtle layered charcoal-olive radial vignette */}
      <div
        className="absolute inset-0 opacity-80"
        style={{
          background:
            'radial-gradient(ellipse 85% 55% at 50% 0%, rgba(143, 161, 132, 0.055), transparent 72%)',
        }}
      />
      <div
        className="absolute inset-0 opacity-65"
        style={{
          background:
            'radial-gradient(ellipse 60% 45% at 85% 100%, rgba(189, 163, 108, 0.03), transparent 70%)',
        }}
      />
      {/* Whisper-light static archival film grain (composited, zero animation cost) */}
      <div className="editorial-grain absolute inset-0 opacity-[0.03]" />
    </div>
  );
}
