export interface TiltTransform {
  rotateX: number;
  rotateY: number;
  glareX: number;
  glareY: number;
  glareOpacity: number;
}

export function clampNumber(value: number, min: number, max: number): number {
  if (!Number.isFinite(value)) return min;
  return Math.min(max, Math.max(min, value));
}

/**
 * Computes dignified, constrained 3D tilt angles and specular glare coordinates
 * from normalized pointer coordinates (-0.5 .. +0.5).
 */
export function computeTiltTransform(
  normalizedX: number,
  normalizedY: number,
  maxDeg = 4.5
): TiltTransform {
  const nx = clampNumber(normalizedX, -0.5, 0.5);
  const ny = clampNumber(normalizedY, -0.5, 0.5);
  const distance = Math.min(1, Math.hypot(nx * 2, ny * 2));

  return {
    rotateX: Number((-ny * 2 * maxDeg).toFixed(3)),
    rotateY: Number((nx * 2 * maxDeg).toFixed(3)),
    glareX: Number(((nx + 0.5) * 100).toFixed(2)),
    glareY: Number(((ny + 0.5) * 100).toFixed(2)),
    glareOpacity: Number((0.12 + distance * 0.14).toFixed(3)),
  };
}

/**
 * Maps raw Lenis/wheel velocity into a subtle, non-linear clamped skew angle
 * so kinetic ribbons and shelves react smoothly without nausea or overshoot.
 */
export function clampScrollVelocitySkew(
  velocity: number,
  maxSkewDeg = 1.8
): number {
  if (!Number.isFinite(velocity) || maxSkewDeg <= 0) return 0;
  const skewed = Math.tanh(velocity * 0.035) * maxSkewDeg;
  return Number(skewed.toFixed(3));
}

export interface OdometerToken {
  kind: 'digit' | 'separator';
  char: string;
  digit?: number;
}

/**
 * Splits a formatted numeric string (with optional decimals & locale commas)
 * into digit drums and static separator tokens for mechanical odometer animation.
 */
export function formatOdometerTokens(
  value: number,
  decimals = 0,
  formatLocale = false
): OdometerToken[] {
  if (!Number.isFinite(value)) {
    return [{ kind: 'digit', char: '0', digit: 0 }];
  }
  let formatted: string;
  if (decimals > 0) {
    formatted = value.toFixed(decimals);
  } else {
    const rounded = Math.round(value);
    formatted = formatLocale ? rounded.toLocaleString('en-US') : String(rounded);
  }

  return Array.from(formatted).map((char) => {
    if (char >= '0' && char <= '9') {
      return { kind: 'digit', char, digit: Number(char) };
    }
    return { kind: 'separator', char };
  });
}

const SCRAMBLE_GLYPHS = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789·/';

/**
 * Deterministically resolves characters left-to-right based on progress (0..1),
 * preserving spaces and punctuation cleanly.
 */
export function resolveScrambleFrame(
  target: string,
  progress: number,
  frameIndex = 0
): string {
  const clampedProgress = clampNumber(progress, 0, 1);
  if (clampedProgress >= 1) return target;
  const total = target.length;
  if (total === 0) return '';

  const revealedCount = Math.floor(clampedProgress * total);
  let output = '';

  for (let i = 0; i < total; i += 1) {
    const ch = target[i];
    if (ch === ' ' || ch === '·' || ch === '/' || ch === '-' || ch === ':') {
      output += ch;
      continue;
    }
    if (i < revealedCount) {
      output += ch;
      continue;
    }
    const glyphIdx = (i * 7 + frameIndex * 5) % SCRAMBLE_GLYPHS.length;
    output += SCRAMBLE_GLYPHS[glyphIdx];
  }

  return output;
}

export function hasPointConverged(
  x: number,
  y: number,
  targetX: number,
  targetY: number,
  epsilon = 0.15
): boolean {
  if (
    !Number.isFinite(x) ||
    !Number.isFinite(y) ||
    !Number.isFinite(targetX) ||
    !Number.isFinite(targetY)
  ) {
    return true;
  }
  return Math.abs(targetX - x) <= epsilon && Math.abs(targetY - y) <= epsilon;
}

export function hasBackdropSettled(params: {
  themeMix: number;
  targetMix: number;
  pointerX: number;
  pointerY: number;
  targetPointerX: number;
  targetPointerY: number;
  primaryDelta: number;
  secondaryDelta: number;
}): boolean {
  return (
    Math.abs(params.targetMix - params.themeMix) <= 0.002 &&
    Math.abs(params.targetPointerX - params.pointerX) <= 0.0015 &&
    Math.abs(params.targetPointerY - params.pointerY) <= 0.0015 &&
    params.primaryDelta <= 0.35 &&
    params.secondaryDelta <= 0.35
  );
}

