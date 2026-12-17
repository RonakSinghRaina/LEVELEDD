import { useEffect, useRef } from 'react';
import { useLocation } from 'react-router-dom';
import { useTheme } from '../context/ThemeContext';
import { useGames } from '../context/GamesContext';
import { useMotionPreferences } from '../hooks/useMotionPreferences';
import { hasBackdropSettled } from '../utils/effectHelpers';
import {
  deriveTitleMoodPalette,
  extractAtmosphericPalette,
  type AtmosphericPalette,
} from '../utils/colorExtraction';

const VERTEX_SHADER = `
  attribute vec2 a_position;
  varying vec2 v_uv;
  void main() {
    v_uv = a_position * 0.5 + 0.5;
    gl_Position = vec4(a_position, 0.0, 1.0);
  }
`;

const FRAGMENT_SHADER = `
  precision mediump float;
  varying vec2 v_uv;
  uniform float u_time;
  uniform vec2 u_mouse;
  uniform vec3 u_primary;
  uniform vec3 u_secondary;
  uniform vec3 u_canvas;
  uniform float u_is_dark;

  float blob(vec2 uv, vec2 center, float radius) {
    float d = length(uv - center);
    return smoothstep(radius, 0.0, d);
  }

  void main() {
    float t = u_time * 0.22;
    vec2 p1 = vec2(0.32 + sin(t * 0.9) * 0.14, 0.16 + cos(t * 0.7) * 0.10) + (u_mouse - 0.5) * 0.08;
    vec2 p2 = vec2(0.76 + cos(t * 0.8) * 0.15, 0.78 + sin(t * 0.65) * 0.12) - (u_mouse - 0.5) * 0.06;
    vec2 p3 = vec2(0.52 + sin(t * 0.55) * 0.18, 0.48 + cos(t * 0.85) * 0.14);

    float b1 = blob(v_uv, p1, 0.72);
    float b2 = blob(v_uv, p2, 0.66);
    float b3 = blob(v_uv, p3, 0.58);

    float intensityPrimary = mix(0.085, 0.065, u_is_dark);
    float intensitySecondary = mix(0.055, 0.045, u_is_dark);

    vec3 col = u_canvas;
    col = mix(col, u_primary, clamp((b1 + b3 * 0.45) * intensityPrimary, 0.0, 0.16));
    col = mix(col, u_secondary, clamp(b2 * intensitySecondary, 0.0, 0.12));

    gl_FragColor = vec4(col, 1.0);
  }
`;

const DARK_CANVAS_RGB = [23 / 255, 23 / 255, 23 / 255] as const;
const LIGHT_CANVAS_RGB = [244 / 255, 242 / 255, 236 / 255] as const;

export function AmbientBackdrop() {
  const { isDark } = useTheme();
  const { games, featuredGame } = useGames();
  const { pathname } = useLocation();
  const { prefersReducedMotion, isTouchDevice } = useMotionPreferences();
  const canvasRef = useRef<HTMLCanvasElement>(null);

  const activeGame = (() => {
    if (pathname.startsWith('/games/')) {
      const slug = pathname.replace('/games/', '').split('/')[0];
      return games.find((g) => g.slug === slug || g.id === slug) ?? featuredGame;
    }
    return featuredGame;
  })();

  const initialPalette = deriveTitleMoodPalette(activeGame?.title ?? 'LEVELED', isDark);
  const targetPaletteRef = useRef<AtmosphericPalette>(initialPalette);
  const currentPrimaryRef = useRef({ ...initialPalette.primary });
  const currentSecondaryRef = useRef({ ...initialPalette.secondary });
  const isDarkRef = useRef(isDark);
  const themeMixRef = useRef(isDark ? 1 : 0);
  const wakeRef = useRef<(() => void) | null>(null);
  const drawImmediateRef = useRef<(() => void) | null>(null);
  const pointerRef = useRef({ x: 0.5, y: 0.35, targetX: 0.5, targetY: 0.35 });

  useEffect(() => {
    isDarkRef.current = isDark;
    themeMixRef.current = isDark ? 1 : 0;
    const immediatePalette = deriveTitleMoodPalette(activeGame?.title ?? 'LEVELED', isDark);
    targetPaletteRef.current = immediatePalette;
    currentPrimaryRef.current = { ...immediatePalette.primary };
    currentSecondaryRef.current = { ...immediatePalette.secondary };
    drawImmediateRef.current?.();
  }, [isDark, activeGame?.title]);

  useEffect(() => {
    let cancelled = false;
    const title = activeGame?.title ?? 'LEVELED';
    const artUrl = activeGame?.bannerUrl || activeGame?.coverUrl;

    const applyPalette = (palette: AtmosphericPalette) => {
      targetPaletteRef.current = palette;
      if (prefersReducedMotion) {
        currentPrimaryRef.current = { ...palette.primary };
        currentSecondaryRef.current = { ...palette.secondary };
        drawImmediateRef.current?.();
      } else {
        wakeRef.current?.();
      }
      const root = document.documentElement;
      root.style.setProperty('--atmosphere-primary', palette.primaryCss);
      root.style.setProperty('--atmosphere-secondary', palette.secondaryCss);
    };

    applyPalette(deriveTitleMoodPalette(title, isDark));
    extractAtmosphericPalette(artUrl, title, isDark).then((extracted) => {
      if (!cancelled) applyPalette(extracted);
    });

    return () => {
      cancelled = true;
    };
  }, [
    activeGame?.id,
    activeGame?.title,
    activeGame?.bannerUrl,
    activeGame?.coverUrl,
    isDark,
    prefersReducedMotion,
  ]);

  useEffect(() => {
    if (prefersReducedMotion || isTouchDevice) return;
    const onMove = (e: PointerEvent) => {
      if (e.pointerType !== 'mouse') return;
      pointerRef.current.targetX = e.clientX / Math.max(1, window.innerWidth);
      pointerRef.current.targetY = 1 - e.clientY / Math.max(1, window.innerHeight);
      wakeRef.current?.();
    };
    window.addEventListener('pointermove', onMove, { passive: true });
    return () => window.removeEventListener('pointermove', onMove);
  }, [prefersReducedMotion, isTouchDevice]);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const gl = canvas.getContext('webgl', {
      alpha: false,
      antialias: false,
      depth: false,
      stencil: false,
      powerPreference: 'low-power',
    });

    const ctx2d = !gl ? canvas.getContext('2d') : null;
    if (!gl && !ctx2d) return;

    let program: WebGLProgram | null = null;
    let uTime: WebGLUniformLocation | null = null;
    let uMouse: WebGLUniformLocation | null = null;
    let uPrimary: WebGLUniformLocation | null = null;
    let uSecondary: WebGLUniformLocation | null = null;
    let uCanvas: WebGLUniformLocation | null = null;
    let uIsDark: WebGLUniformLocation | null = null;

    if (gl) {
      const compile = (type: number, source: string) => {
        const shader = gl.createShader(type);
        if (!shader) return null;
        gl.shaderSource(shader, source);
        gl.compileShader(shader);
        if (!gl.getShaderParameter(shader, gl.COMPILE_STATUS)) {
          gl.deleteShader(shader);
          return null;
        }
        return shader;
      };
      const vs = compile(gl.VERTEX_SHADER, VERTEX_SHADER);
      const fs = compile(gl.FRAGMENT_SHADER, FRAGMENT_SHADER);
      if (vs && fs) {
        program = gl.createProgram();
        if (program) {
          gl.attachShader(program, vs);
          gl.attachShader(program, fs);
          gl.linkProgram(program);
          if (gl.getProgramParameter(program, gl.LINK_STATUS)) {
            gl.useProgram(program);
            const buf = gl.createBuffer();
            gl.bindBuffer(gl.ARRAY_BUFFER, buf);
            gl.bufferData(
              gl.ARRAY_BUFFER,
              new Float32Array([-1, -1, 1, -1, -1, 1, 1, 1]),
              gl.STATIC_DRAW
            );
            const posLoc = gl.getAttribLocation(program, 'a_position');
            gl.enableVertexAttribArray(posLoc);
            gl.vertexAttribPointer(posLoc, 2, gl.FLOAT, false, 0, 0);
            uTime = gl.getUniformLocation(program, 'u_time');
            uMouse = gl.getUniformLocation(program, 'u_mouse');
            uPrimary = gl.getUniformLocation(program, 'u_primary');
            uSecondary = gl.getUniformLocation(program, 'u_secondary');
            uCanvas = gl.getUniformLocation(program, 'u_canvas');
            uIsDark = gl.getUniformLocation(program, 'u_is_dark');
          } else {
            program = null;
          }
        }
      }
    }

    let rafId = 0;
    let lastDraw = performance.now();
    const startTime = lastDraw;

    const drawFrame = (now: number): boolean => {
      const dt = Math.min(0.08, Math.max(0.001, (now - lastDraw) * 0.001));
      lastDraw = now;
      const elapsed = (now - startTime) * 0.001;

      const p = pointerRef.current;
      p.x += (p.targetX - p.x) * 0.08;
      p.y += (p.targetY - p.y) * 0.08;

      const blend = prefersReducedMotion ? 1 : 1 - Math.exp(-dt * 9.5);
      const targetMix = isDarkRef.current ? 1 : 0;
      themeMixRef.current += (targetMix - themeMixRef.current) * blend;
      if (Math.abs(targetMix - themeMixRef.current) < 0.002) {
        themeMixRef.current = targetMix;
      }

      const targetPal = targetPaletteRef.current;
      const cp = currentPrimaryRef.current;
      const cs = currentSecondaryRef.current;
      cp.r += (targetPal.primary.r - cp.r) * blend;
      cp.g += (targetPal.primary.g - cp.g) * blend;
      cp.b += (targetPal.primary.b - cp.b) * blend;
      cs.r += (targetPal.secondary.r - cs.r) * blend;
      cs.g += (targetPal.secondary.g - cs.g) * blend;
      cs.b += (targetPal.secondary.b - cs.b) * blend;

      const mixVal = themeMixRef.current;
      const canvasRgb = [
        LIGHT_CANVAS_RGB[0] + (DARK_CANVAS_RGB[0] - LIGHT_CANVAS_RGB[0]) * mixVal,
        LIGHT_CANVAS_RGB[1] + (DARK_CANVAS_RGB[1] - LIGHT_CANVAS_RGB[1]) * mixVal,
        LIGHT_CANVAS_RGB[2] + (DARK_CANVAS_RGB[2] - LIGHT_CANVAS_RGB[2]) * mixVal,
      ];

      if (gl && program) {
        gl.viewport(0, 0, canvas.width, canvas.height);
        gl.uniform1f(uTime, prefersReducedMotion ? 0 : elapsed);
        gl.uniform2f(uMouse, p.x, p.y);
        gl.uniform3f(uPrimary, cp.r / 255, cp.g / 255, cp.b / 255);
        gl.uniform3f(uSecondary, cs.r / 255, cs.g / 255, cs.b / 255);
        gl.uniform3f(uCanvas, canvasRgb[0], canvasRgb[1], canvasRgb[2]);
        gl.uniform1f(uIsDark, mixVal);
        gl.drawArrays(gl.TRIANGLE_STRIP, 0, 4);
      } else if (ctx2d) {
        const w = canvas.width;
        const h = canvas.height;
        const r = Math.round(canvasRgb[0] * 255);
        const g = Math.round(canvasRgb[1] * 255);
        const b = Math.round(canvasRgb[2] * 255);
        ctx2d.fillStyle = `rgb(${r}, ${g}, ${b})`;
        ctx2d.fillRect(0, 0, w, h);

        const g1 = ctx2d.createRadialGradient(
          w * (0.35 + (p.x - 0.5) * 0.08),
          h * (0.2 + (0.5 - p.y) * 0.06),
          0,
          w * 0.4,
          h * 0.25,
          w * 0.72
        );
        g1.addColorStop(
          0,
          `rgba(${Math.round(cp.r)}, ${Math.round(cp.g)}, ${Math.round(cp.b)}, ${0.08 + mixVal * 0.02})`
        );
        g1.addColorStop(1, 'transparent');
        ctx2d.fillStyle = g1;
        ctx2d.fillRect(0, 0, w, h);

        const g2 = ctx2d.createRadialGradient(
          w * (0.78 - (p.x - 0.5) * 0.06),
          h * (0.82 - (0.5 - p.y) * 0.05),
          0,
          w * 0.78,
          h * 0.82,
          w * 0.6
        );
        g2.addColorStop(
          0,
          `rgba(${Math.round(cs.r)}, ${Math.round(cs.g)}, ${Math.round(cs.b)}, ${0.055 + mixVal * 0.01})`
        );
        g2.addColorStop(1, 'transparent');
        ctx2d.fillStyle = g2;
        ctx2d.fillRect(0, 0, w, h);
      }

      const primaryDelta =
        Math.abs(targetPal.primary.r - cp.r) +
        Math.abs(targetPal.primary.g - cp.g) +
        Math.abs(targetPal.primary.b - cp.b);
      const secondaryDelta =
        Math.abs(targetPal.secondary.r - cs.r) +
        Math.abs(targetPal.secondary.g - cs.g) +
        Math.abs(targetPal.secondary.b - cs.b);

      return hasBackdropSettled({
        themeMix: mixVal,
        targetMix,
        pointerX: p.x,
        pointerY: p.y,
        targetPointerX: p.targetX,
        targetPointerY: p.targetY,
        primaryDelta,
        secondaryDelta,
      });
    };

    drawImmediateRef.current = () => {
      drawFrame(performance.now());
    };
    drawFrame(startTime);

    if (prefersReducedMotion) {
      return () => {
        drawImmediateRef.current = null;
        wakeRef.current = null;
      };
    }

    let lastSchedule = startTime;
    const loop = (now: number) => {
      if (document.hidden) {
        rafId = 0;
        return;
      }
      if (now - lastSchedule >= 24) {
        lastSchedule = now;
        const settled = drawFrame(now);
        if (settled) {
          rafId = 0;
          return;
        }
      }
      rafId = window.requestAnimationFrame(loop);
    };

    wakeRef.current = () => {
      lastDraw = performance.now();
      if (rafId === 0 && !document.hidden) {
        rafId = window.requestAnimationFrame(loop);
      }
    };

    rafId = window.requestAnimationFrame(loop);
    return () => {
      drawImmediateRef.current = null;
      wakeRef.current = null;
      if (rafId !== 0) window.cancelAnimationFrame(rafId);
    };
  }, [prefersReducedMotion]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-0 z-0 overflow-hidden bg-canvas"
    >
      <canvas
        ref={canvasRef}
        width={128}
        height={72}
        data-testid="ambient-shader-canvas"
        className="h-full w-full opacity-95"
      />
      <div
        className={`editorial-grain absolute inset-0 ${
          isDark ? 'opacity-[0.032]' : 'opacity-[0.024]'
        }`}
      />
    </div>
  );
}
