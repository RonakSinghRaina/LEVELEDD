export function AmbientBackdrop() {
  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 -z-10 overflow-hidden bg-[#171717]"
    >
      {/* Ultra-subtle archival grain only — restrained charcoal canvas */}
      <div className="editorial-grain absolute inset-0 opacity-[0.025] mix-blend-overlay" />
    </div>
  );
}
