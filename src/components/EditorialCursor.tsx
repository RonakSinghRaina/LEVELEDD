import { useEffect, useRef, useState } from 'react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';

/**
 * Clean minimal precision cursor dot + lerp-trailing hairline ring.
 * Gently expands when hovering interactive targets with zero distracting text labels,
 * and disables automatically on touch screens or reduced-motion settings.
 */
export function EditorialCursor() {
  const { allowTilt } = useMotionPreferences();
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);
  const [isHoveringInteractive, setIsHoveringInteractive] = useState(false);

  const stateRef = useRef({
    targetX: -100,
    targetY: -100,
    ringX: -100,
    ringY: -100,
    pressed: false,
    visible: false,
    hovering: false,
  });

  useEffect(() => {
    if (!allowTilt || typeof window === 'undefined') {
      setIsVisible(false);
      return;
    }

    const isInteractiveTarget = (target: EventTarget | null): boolean => {
      if (!(target instanceof Element)) return false;
      return Boolean(
        target.closest('a, button, [role="button"], select, input[type="checkbox"], input[type="radio"]')
      );
    };

    const onPointerMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      const s = stateRef.current;
      s.targetX = e.clientX;
      s.targetY = e.clientY;
      if (!s.visible) {
        s.ringX = e.clientX;
        s.ringY = e.clientY;
        s.visible = true;
        setIsVisible(true);
      }
      const nextHover = isInteractiveTarget(e.target);
      if (nextHover !== s.hovering) {
        s.hovering = nextHover;
        setIsHoveringInteractive(nextHover);
      }
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      stateRef.current.pressed = true;
    };

    const onPointerUp = () => {
      stateRef.current.pressed = false;
    };

    const onMouseLeave = () => {
      stateRef.current.visible = false;
      stateRef.current.hovering = false;
      setIsVisible(false);
      setIsHoveringInteractive(false);
    };

    let rafId = 0;
    const render = () => {
      const s = stateRef.current;
      s.ringX += (s.targetX - s.ringX) * 0.17;
      s.ringY += (s.targetY - s.ringY) * 0.17;

      if (dotRef.current) {
        const dotScale = s.pressed ? 0.72 : 1;
        dotRef.current.style.transform = `translate3d(${s.targetX}px, ${s.targetY}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      }
      if (ringRef.current) {
        const ringScale = s.pressed ? 0.88 : s.hovering ? 1.32 : 1;
        ringRef.current.style.transform = `translate3d(${s.ringX}px, ${s.ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;
      }

      rafId = window.requestAnimationFrame(render);
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);
    rafId = window.requestAnimationFrame(render);

    return () => {
      window.cancelAnimationFrame(rafId);
      window.removeEventListener('pointermove', onPointerMove);
      window.removeEventListener('pointerdown', onPointerDown);
      window.removeEventListener('pointerup', onPointerUp);
      document.documentElement.removeEventListener('mouseleave', onMouseLeave);
    };
  }, [allowTilt]);

  if (!allowTilt) return null;

  return (
    <div
      data-testid="editorial-cursor"
      aria-hidden="true"
      className={`pointer-events-none fixed inset-0 z-[120] transition-opacity duration-200 ${
        isVisible ? 'opacity-100' : 'opacity-0'
      }`}
    >
      {/* Subtle trailing hairline ring */}
      <div
        ref={ringRef}
        className={`fixed top-0 left-0 h-7 w-7 rounded-full border transition-[border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] mix-blend-difference ${
          isHoveringInteractive ? 'border-white/90' : 'border-white/55'
        }`}
      />

      {/* Crisp center anchor dot */}
      <div
        ref={dotRef}
        className="fixed top-0 left-0 h-1.5 w-1.5 rounded-full bg-white opacity-85 mix-blend-difference"
      />
    </div>
  );
}
