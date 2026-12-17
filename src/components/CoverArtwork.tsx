import { memo, useEffect, useRef, useState } from 'react';
import { isSpotlightUrlPreloaded } from '../utils/spotlightMedia';

interface CoverArtworkProps {
  src?: string;
  alt: string;
  title: string;
  subtitle?: string;
  aspect?: 'portrait' | 'banner' | 'screenshot';
  className?: string;
  priority?: boolean;
  fetchPriority?: 'high' | 'low' | 'auto';
  monochrome?: boolean;
  compact?: boolean;
}

function getCoverMonogram(title: string): string {
  const words = title
    .trim()
    .split(/[\s\-:]+/)
    .map((part) => part.replace(/[^a-zA-Z0-9]/g, ''))
    .filter(Boolean);
  if (words.length >= 2) {
    return `${words[0][0]}${words[1][0]}`.toUpperCase();
  }
  if (words.length === 1) {
    return words[0].slice(0, 2).toUpperCase();
  }
  return 'LV';
}

export const CoverArtwork = memo(function CoverArtwork({
  src,
  alt,
  title,
  subtitle,
  aspect = 'portrait',
  className = '',
  priority = false,
  fetchPriority,
  monochrome = false,
  compact = false,
}: CoverArtworkProps) {
  const imgRef = useRef<HTMLImageElement>(null);
  const [failed, setFailed] = useState(false);
  const [loaded, setLoaded] = useState(() => isSpotlightUrlPreloaded(src));

  useEffect(() => {
    setFailed(false);
    if (
      isSpotlightUrlPreloaded(src) ||
      (imgRef.current && imgRef.current.complete && imgRef.current.naturalWidth > 0)
    ) {
      setLoaded(true);
    } else {
      setLoaded(false);
    }
  }, [src]);

  const aspectClass =
    aspect === 'banner'
      ? 'aspect-[16/9]'
      : aspect === 'screenshot'
        ? 'aspect-[16/10]'
        : 'aspect-[3/4]';

  const hasValidSrc = Boolean(src && src.trim() && !failed);
  const imgFetchPriority = fetchPriority ?? (priority ? 'high' : undefined);

  return (
    <div
      className={`relative overflow-hidden bg-surface ${aspectClass} ${className}`}
    >
      {hasValidSrc ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="skeleton-shimmer absolute inset-0 z-0"
            />
          )}
          <img
            ref={imgRef}
            src={src}
            alt={alt}
            loading={priority ? 'eager' : 'lazy'}
            decoding="async"
            fetchPriority={imgFetchPriority}
            referrerPolicy="no-referrer"
            onLoad={() => setLoaded(true)}
            onError={() => setFailed(true)}
            className={`relative z-[1] h-full w-full object-cover object-center transition-transform duration-[600ms] ease-[cubic-bezier(0.16,1,0.3,1)] ${
              monochrome ? 'spotlight-monochrome' : ''
            }`}
          />
          {monochrome && loaded && (
            <div
              aria-hidden="true"
              className="editorial-grain pointer-events-none absolute inset-0 z-[2] opacity-[0.06] mix-blend-overlay"
            />
          )}
        </>
      ) : compact ? (
        <div className="flex h-full w-full flex-col items-center justify-center gap-1.5 bg-surface px-1 select-none">
          <span aria-hidden="true" className="h-[1.5px] w-3.5 bg-accent/70" />
          <span className="font-display text-[11px] font-bold uppercase tracking-[0.12em] leading-none text-ink-muted">
            {getCoverMonogram(title || '')}
          </span>
          <span aria-hidden="true" className="h-px w-3.5 bg-hairline" />
        </div>
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-surface p-5 border border-hairline">
          <div className="flex items-center justify-between">
            <span className="h-px w-8 bg-accent" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-ink-muted uppercase">
              Archive
            </span>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-base font-bold uppercase tracking-[-0.01em] leading-snug text-ink line-clamp-3">
              {title || 'Untitled Entry'}
            </p>
            {subtitle && (
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-ink-muted truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div className="h-px w-full bg-hairline" />
        </div>
      )}
    </div>
  );
});
