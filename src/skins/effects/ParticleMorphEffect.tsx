import { useEffect, useRef } from 'react';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

interface Point {
  /** 타일 중심 기준 정규화 좌표 (-0.5 ~ 0.5) */
  x: number;
  y: number;
}

interface MorphParticle {
  sx: number;
  sy: number;
  mx: number;
  my: number;
  ex: number;
  ey: number;
  swirl: number;
  size: number;
  hueMix: number;
}

const PARTICLE_COUNT = 96;
const CORNERS_COUNT = 36;
const SAMPLE_SIZE = 96;
const CANVAS_PAD_SCALE = 1.68; // 타일 바깥 여백까지 입자가 퍼졌다가 다시 모여듦

const glyphCache = new Map<string, Point[]>();

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

/** 오프스크린 캔버스에서 숫자(1~12)의 실제 폰트 픽셀 실루엣 좌표를 추출한다 */
function sampleGlyphPoints(
  num: number,
  fontFamily: string,
  fontWeight: string,
  fontRatio: number,
  targetCount: number,
): Point[] {
  const fontStatus = typeof document !== 'undefined' && document.fonts ? document.fonts.status : 'loaded';
  const roundedRatio = Math.round(fontRatio * 20) / 20;
  const key = `${num}|${fontFamily}|${fontWeight}|${roundedRatio}|${targetCount}|${fontStatus}`;
  const cached = glyphCache.get(key);
  if (cached) return cached;

  const off = document.createElement('canvas');
  off.width = SAMPLE_SIZE;
  off.height = SAMPLE_SIZE;
  const ctx = off.getContext('2d', { willReadFrequently: true });
  if (!ctx) return makeRingPoints(targetCount, 0.25);

  ctx.clearRect(0, 0, SAMPLE_SIZE, SAMPLE_SIZE);
  ctx.fillStyle = '#ffffff';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const px = Math.max(24, Math.min(72, Math.round(SAMPLE_SIZE * roundedRatio)));
  ctx.font = `${fontWeight} ${px}px ${fontFamily}`;
  ctx.fillText(String(num), SAMPLE_SIZE / 2, SAMPLE_SIZE / 2 + px * 0.03);

  const img = ctx.getImageData(0, 0, SAMPLE_SIZE, SAMPLE_SIZE).data;
  const raw: Point[] = [];
  const step = 2;
  for (let y = 0; y < SAMPLE_SIZE; y += step) {
    for (let x = 0; x < SAMPLE_SIZE; x += step) {
      if (img[(y * SAMPLE_SIZE + x) * 4 + 3] > 110) {
        raw.push({
          x: x / SAMPLE_SIZE - 0.5,
          y: y / SAMPLE_SIZE - 0.5,
        });
      }
    }
  }

  if (!raw.length) return makeRingPoints(targetCount, 0.22);

  // targetCount 개로 고르게 리샘플링
  const out: Point[] = [];
  for (let i = 0; i < targetCount; i++) {
    const idx = Math.floor((i * raw.length) / targetCount);
    const p = raw[idx];
    const jx = (hash01(i * 13 + num) - 0.5) * 0.012;
    const jy = (hash01(i * 29 + num) - 0.5) * 0.012;
    out.push({ x: p.x + jx, y: p.y + jy });
  }

  if (glyphCache.size > 120) glyphCache.clear();
  glyphCache.set(key, out);
  return out;
}

/** 빈 칸 착수 시 외곽 시계 링에서 입자가 모여들도록 원형 시작점 생성 */
function makeRingPoints(count: number, radius = 0.44): Point[] {
  return Array.from({ length: count }, (_, i) => {
    const angle = (i / count) * Math.PI * 2 + (hash01(i * 7) - 0.5) * 0.14;
    const r = radius * (0.85 + hash01(i * 17) * 0.35);
    return { x: Math.cos(angle) * r, y: Math.sin(angle) * r };
  });
}

function parseRgb(color: string): [number, number, number] {
  const s = color.trim();
  const rgbMatch = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])];
  }
  const hex = s.replace('#', '');
  if (hex.length === 3) {
    return [
      parseInt(hex[0] + hex[0], 16),
      parseInt(hex[1] + hex[1], 16),
      parseInt(hex[2] + hex[2], 16),
    ];
  }
  if (hex.length >= 6) {
    return [
      parseInt(hex.slice(0, 2), 16),
      parseInt(hex.slice(2, 4), 16),
      parseInt(hex.slice(4, 6), 16),
    ];
  }
  return [244, 238, 226];
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

function easeOutCubic(t: number) {
  return 1 - (1 - t) ** 3;
}

function easeInOutCubic(t: number) {
  return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
}

/**
 * 입자 재구성 이펙트 (place.morph)
 * 이전 숫자(prevValue)가 픽셀 입자로 해체되어 사방으로 퍼진 뒤,
 * 다시 회전하며 모여들어 새 숫자(value)의 실루엣을 완성한다.
 */
export function ParticleMorphEffect({ prevValue, value, by, climax, corners }: PlaceEffectProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const numRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      if (numRef.current) numRef.current.style.opacity = '1';
      return;
    }

    const tileEl = root.parentElement;
    if (!tileEl) return;

    const rect = tileEl.getBoundingClientRect();
    const tileW = Math.max(44, rect.width);
    const tileH = Math.max(44, rect.height);
    const cw = Math.round(tileW * CANVAS_PAD_SCALE);
    const ch = Math.round(tileH * CANVAS_PAD_SCALE);
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) {
      if (numRef.current) numRef.current.style.opacity = '1';
      return;
    }

    const cs = getComputedStyle(tileEl);
    const fontFamily = cs.fontFamily || "'Outfit', sans-serif";
    const fontWeight = cs.fontWeight || '700';
    const fontRatio = (parseFloat(cs.fontSize) || tileH * 0.44) / tileH;

    const numRgb = parseRgb(cs.color || '#f5f0e6');
    const accentVar = by === 1 ? '--p1' : by === 'system' ? '--brass' : '--p0';
    const accentRgb = parseRgb(cs.getPropertyValue(accentVar) || '#eb9846');
    const goldRgb = parseRgb(cs.getPropertyValue('--gold') || '#f0c965');

    const count = corners ? CORNERS_COUNT : PARTICLE_COUNT;
    const startPts = corners
      ? makeRingPoints(count, 0.14)
      : prevValue !== null
        ? sampleGlyphPoints(prevValue, fontFamily, fontWeight, fontRatio, count)
        : makeRingPoints(count, 0.46);
    const endPts = corners
      ? makeRingPoints(count, 0.08)
      : sampleGlyphPoints(value, fontFamily, fontWeight, fontRatio, count);

    // 입자 페어링: 약간의 오프셋 순열을 줘서 교차하며 자연스럽게 재조립되도록 구성
    const offset = (value * 17 + (prevValue ?? 3) * 11) % count;
    const particles: MorphParticle[] = Array.from({ length: count }, (_, i) => {
      const s = startPts[i];
      const e = endPts[(i * 7 + offset) % count];
      const baseAngle = Math.atan2(s.y, s.x) + (hash01(i * 19 + value) - 0.5) * 0.75 + 0.45;
      const spread = corners
        ? 0.24 + hash01(i * 31) * 0.18
        : 0.34 + hash01(i * 31 + value) * 0.34;
      return {
        sx: s.x,
        sy: s.y,
        mx: Math.cos(baseAngle) * spread,
        my: Math.sin(baseAngle) * spread,
        ex: e.x,
        ey: e.y,
        swirl: (hash01(i * 43) > 0.5 ? 1 : -1) * (0.05 + hash01(i * 53) * 0.09),
        size: Math.max(1.3, tileW * (0.019 + hash01(i * 23) * 0.017)),
        hueMix: hash01(i * 61),
      };
    });

    const duration = climax ? 1380 : 620;
    const hasPrev = prevValue !== null && !corners;
    const startTime = performance.now();
    let raf = 0;

    if (numRef.current) numRef.current.style.opacity = '0';

    const draw = (now: number) => {
      const u = Math.min(1, (now - startTime) / duration);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      const cx = cw / 2;
      const cy = ch / 2;

      // 최종 안착 구간에서 캔버스→DOM 숫자 크로스페이드
      const solidifyStart = 0.84;
      const solidifyT = u <= solidifyStart ? 0 : (u - solidifyStart) / (1 - solidifyStart);
      const canvasAlpha = corners ? Math.sin(u * Math.PI) : 1 - solidifyT;
      if (numRef.current) {
        numRef.current.style.opacity = String(solidifyT);
      }

      if (canvasAlpha > 0.01) {
        for (let i = 0; i < particles.length; i++) {
          const p = particles[i];
          let x: number;
          let y: number;
          let glow: number;
          let alpha = canvasAlpha;

          if (hasPrev) {
            // 1) 0 -> 0.42: 기존 숫자에서 바깥으로 산개
            // 2) 0.42 -> 0.88: 흩어진 입자들이 새 숫자 실루엣으로 재결집
            if (u < 0.42) {
              const t = easeOutCubic(u / 0.42);
              x = lerp(p.sx, p.mx, t);
              y = lerp(p.sy, p.my, t);
              glow = t;
            } else {
              const t = easeInOutCubic(Math.min(1, (u - 0.42) / 0.46));
              const arc = Math.sin(t * Math.PI) * p.swirl;
              const dx = p.ex - p.mx;
              const dy = p.ey - p.my;
              x = lerp(p.mx, p.ex, t) - dy * arc;
              y = lerp(p.my, p.ey, t) + dx * arc;
              glow = 1 - t;
            }
          } else if (corners) {
            // 2인 양방향 모드: 중앙에서 가볍게 퍼졌다가 사라짐
            const t = easeOutCubic(u);
            x = lerp(p.sx, p.mx, t);
            y = lerp(p.sy, p.my, t);
            glow = 1;
          } else {
            // 빈 칸 착수: 외곽 시계 링에서 입자가 회전하며 모여 새 숫자 형성
            const t = easeInOutCubic(Math.min(1, u / 0.86));
            const arc = Math.sin(t * Math.PI) * p.swirl * 1.4;
            const dx = p.ex - p.sx;
            const dy = p.ey - p.sy;
            x = lerp(p.sx, p.ex, t) - dy * arc;
            y = lerp(p.sy, p.ey, t) + dx * arc;
            glow = 1 - t * 0.85;
            alpha = canvasAlpha * Math.min(1, u / 0.16);
          }

          // 공중에 떠 있을 때는 플레이어/황금빛, 숫자에 안착할수록 선명한 숫자 색으로 수렴
          const midRgb = p.hueMix > 0.45 ? accentRgb : goldRgb;
          const r = Math.round(lerp(numRgb[0], midRgb[0], glow * 0.92));
          const g = Math.round(lerp(numRgb[1], midRgb[1], glow * 0.92));
          const b = Math.round(lerp(numRgb[2], midRgb[2], glow * 0.92));
          const rad = p.size * (0.85 + glow * 0.45);

          ctx.fillStyle = `rgba(${r}, ${g}, ${b}, ${alpha.toFixed(3)})`;
          ctx.beginPath();
          ctx.arc(cx + x * tileW, cy + y * tileH, rad, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      if (u < 1) {
        raf = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, cw, ch);
        if (numRef.current) numRef.current.style.opacity = '1';
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [prevValue, value, by, climax, corners]);

  return (
    <span ref={rootRef} className={cls('pfx pfx-morph', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <canvas ref={canvasRef} className="pfx-morph-canvas" />
      {!corners && (
        <span ref={numRef} className="pfx-morph-num">
          {value}
        </span>
      )}
    </span>
  );
}
