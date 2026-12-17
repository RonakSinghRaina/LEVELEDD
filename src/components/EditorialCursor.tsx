import { useEffect, useRef, useState } from 'react';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { hasPointConverged } from '../utils/effectHelpers';

/**
 * Clean minimal precision cursor dot + lerp-trailing hairline ring.
 * Sleeps automatically when the pointer converges to avoid idle RAF churn,
 * and updates interactive ring contrast directly on the DOM node with zero re-renders.
 */
export function EditorialCursor() {
  const { allowTilt } = useMotionPreferences();
  const ringRef = useRef<HTMLDivElement>(null);
  const dotRef = useRef<HTMLDivElement>(null);
  const [isVisible, setIsVisible] = useState(false);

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

    let rafId = 0;

    const applyTransforms = () => {
      const s = stateRef.current;
      if (dotRef.current) {
        const dotScale = s.pressed ? 0.72 : 1;
        dotRef.current.style.transform = `translate3d(${s.targetX}px, ${s.targetY}px, 0) translate(-50%, -50%) scale(${dotScale})`;
      }
      if (ringRef.current) {
        const ringScale = s.pressed ? 0.88 : s.hovering ? 1.32 : 1;
        ringRef.current.style.transform = `translate3d(${s.ringX}px, ${s.ringY}px, 0) translate(-50%, -50%) scale(${ringScale})`;
        ringRef.current.style.borderColor = s.hovering
          ? 'rgba(255, 255, 255, 0.9)'
          : 'rgba(255, 255, 255, 0.55)';
      }
    };

    const render = () => {
      const s = stateRef.current;
      s.ringX += (s.targetX - s.ringX) * 0.22;
      s.ringY += (s.targetY - s.ringY) * 0.22;

      const settled = hasPointConverged(s.ringX, s.ringY, s.targetX, s.targetY, 0.15);
      if (settled) {
        s.ringX = s.targetX;
        s.ringY = s.targetY;
      }

      applyTransforms();

      if (settled || !s.visible) {
        rafId = 0;
        return;
      }

      rafId = window.requestAnimationFrame(render);
    };

    const wakeLoop = () => {
      if (rafId === 0 && stateRef.current.visible) {
        rafId = window.requestAnimationFrame(render);
      }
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
      s.hovering = isInteractiveTarget(e.target);
      applyTransforms();
      wakeLoop();
    };

    const onPointerDown = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      stateRef.current.pressed = true;
      applyTransforms();
      wakeLoop();
    };

    const onPointerUp = () => {
      stateRef.current.pressed = false;
      applyTransforms();
      wakeLoop();
    };

    const onMouseLeave = () => {
      stateRef.current.visible = false;
      stateRef.current.hovering = false;
      setIsVisible(false);
      if (rafId !== 0) {
        window.cancelAnimationFrame(rafId);
        rafId = 0;
      }
    };

    window.addEventListener('pointermove', onPointerMove, { passive: true });
    window.addEventListener('pointerdown', onPointerDown, { passive: true });
    window.addEventListener('pointerup', onPointerUp, { passive: true });
    document.documentElement.addEventListener('mouseleave', onMouseLeave);

    return () => {
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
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
      <div
        ref={ringRef}
        style={{ borderColor: 'rgba(255, 255, 255, 0.55)' }}
        className="fixed top-0 left-0 h-7 w-7 rounded-full border transition-[border-color,opacity] duration-200 ease-[cubic-bezier(0.16,1,0.3,1)] mix-blend-difference"
      />
      <div
        ref={dotRef}
        className="fixed top-0 left-0 h-1.5 w-1.5 rounded-full bg-white opacity-85 mix-blend-difference"
      />
    </div>
  );
}
