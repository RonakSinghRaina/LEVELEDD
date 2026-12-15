export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#171717]"
    >
      {/* Subtle static vignette — zero per-frame SVG filter or blend-mode repaint cost */}
      <div
        className="absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(ellipse 80% 55% at 50% 0%, rgba(166, 180, 154, 0.035), transparent 70%)',
        }}
      />
    </div>
  );
}
