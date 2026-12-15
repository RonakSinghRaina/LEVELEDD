import { useEffect, useRef, useState } from 'react';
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
}

export function CoverArtwork({
  src,
  alt,
  title,
  subtitle,
  aspect = 'portrait',
  className = '',
  priority = false,
  fetchPriority,
  monochrome = false,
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
      className={`relative overflow-hidden bg-[#222222] ${aspectClass} ${className}`}
    >
      {hasValidSrc ? (
        <>
          {!loaded && (
            <div
              aria-hidden="true"
              className="skeleton-shimmer absolute inset-0"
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
            className={`h-full w-full object-cover object-center transition-[transform,opacity] duration-500 ease-[cubic-bezier(0.16,1,0.3,1)] ${
              monochrome ? 'spotlight-monochrome' : ''
            } ${loaded ? 'opacity-100' : 'opacity-0'}`}
          />
          {monochrome && loaded && (
            <div
              aria-hidden="true"
              className="editorial-grain pointer-events-none absolute inset-0 opacity-[0.06] mix-blend-overlay"
            />
          )}
        </>
      ) : (
        <div className="flex h-full w-full flex-col justify-between bg-[#222222] p-5 border border-[#373936]">
          <div className="flex items-center justify-between">
            <span className="h-px w-8 bg-[#A6B49A]" />
            <span className="font-mono text-[10px] tracking-[0.2em] text-[#A7A29E] uppercase">
              Archive
            </span>
          </div>
          <div className="space-y-1.5">
            <p className="font-display text-base font-bold uppercase tracking-[-0.01em] leading-snug text-[#F1EEE8] line-clamp-3">
              {title || 'Untitled Entry'}
            </p>
            {subtitle && (
              <p className="font-mono text-[10px] uppercase tracking-[0.14em] text-[#A7A29E] truncate">
                {subtitle}
              </p>
            )}
          </div>
          <div className="h-px w-full bg-[#373936]" />
        </div>
      )}
    </div>
  );
}
