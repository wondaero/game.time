import { useEffect, useRef } from 'react';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

type CollapseMode = 'sandfall' | 'shatter' | 'implode';

interface Shard {
  /** 타일 좌상단 기준 원래 위치(px) */
  ox: number;
  oy: number;
  w: number;
  h: number;
  /** 이탈 시작 시점 (0 ~ 0.45) */
  delay: number;
  /** 초기 속도 (px / duration) */
  vx: number;
  vy: number;
  /** 중력 가속도 */
  gravity: number;
  /** 회전 속도 (rad) */
  spin: number;
  /** implode용 소용돌이 곡률 */
  swirl: number;
  /** 픽셀 색상 RGB */
  r: number;
  g: number;
  b: number;
  /** 숫자 픽셀 여부 (살짝 강조) */
  isGlyph: boolean;
}

const GRID = 14; // 14x14 = 196개 입자 (모바일 60fps 최적)
const PAD_LEFT = 0.85;
const PAD_RIGHT = 0.85;
const PAD_TOP = 0.75;
const PAD_BOTTOM = 1.45; // 낙하·비산 입자가 절대 경계에 닿지 않는 넉넉한 여백

function hash01(seed: number): number {
  const x = Math.sin(seed * 127.1 + 311.7) * 43758.5453;
  return x - Math.floor(x);
}

function parseColor(color: string, fallback: [number, number, number]): [number, number, number] {
  const s = color.trim();
  const m = s.match(/rgba?\(\s*([\d.]+)[,\s]+([\d.]+)[,\s]+([\d.]+)/i);
  if (m) return [Number(m[1]), Number(m[2]), Number(m[3])];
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
  return fallback;
}

function lerp(a: number, b: number, t: number) {
  return a + (b - a) * t;
}

interface CollapseProps extends PlaceEffectProps {
  mode: CollapseMode;
}

/**
 * 2레이어 타일 붕괴 리빌 이펙트
 * - 아래 레이어: 이미 배치된 새 타일(신규 숫자 value)
 * - 위 레이어: 옛 타일(배경 + 테두리 + 옛 숫자 prevValue)을 14×14 입자로 쪼개어
 *   아래로 쏟아지게(sandfall) 또는 사방으로 비산(shatter)시키며 새 타일을 드러낸다.
 * - 모든 입자는 캔버스 경계에 닿기 전에 완전히 투명해져 사각형 잘림이 발생하지 않는다.
 */
function TileCollapseEffect({ prevValue, value, by, climax, corners, mode }: CollapseProps) {
  const rootRef = useRef<HTMLSpanElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);

  useEffect(() => {
    const root = rootRef.current;
    const canvas = canvasRef.current;
    if (!root || !canvas) return;

    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) return;

    const tileEl = root.parentElement;
    if (!tileEl) return;

    const rect = tileEl.getBoundingClientRect();
    const tw = Math.max(44, rect.width);
    const th = Math.max(44, rect.height);
    const offX = tw * PAD_LEFT;
    const offY = th * PAD_TOP;
    const cw = Math.round(tw * (1 + PAD_LEFT + PAD_RIGHT));
    const ch = Math.round(th * (1 + PAD_TOP + PAD_BOTTOM));
    const dpr = Math.min(window.devicePixelRatio || 1, 2);

    canvas.width = Math.round(cw * dpr);
    canvas.height = Math.round(ch * dpr);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. 오프스크린에 "옛 타일"의 실제 외형(배경 + 테두리 + 옛 숫자)을 1:1로 렌더링
    const cs = getComputedStyle(tileEl);
    const tileBg =
      prevValue !== null
        ? cs.getPropertyValue('--tile-filled').trim() || '#1e2531'
        : cs.getPropertyValue('--tile').trim() || '#12161d';
    const tileBorder = cs.getPropertyValue('--tile-border').trim() || 'rgba(243,238,228,0.14)';
    const numColor = cs.color || '#f5f0e6';
    const fontFamily = cs.fontFamily || "'Outfit', sans-serif";
    const fontWeight = cs.fontWeight || '700';
    const fontSize = parseFloat(cs.fontSize) || th * 0.44;
    const accentVar = by === 1 ? '--p1' : by === 'system' ? '--brass' : '--p0';
    const accentRgb = parseColor(cs.getPropertyValue(accentVar), [235, 152, 70]);
    const bgRgb = parseColor(tileBg, [30, 37, 49]);

    const off = document.createElement('canvas');
    const ow = Math.round(tw);
    const oh = Math.round(th);
    off.width = ow;
    off.height = oh;
    const octx = off.getContext('2d', { willReadFrequently: true });
    if (!octx) return;

    // 옛 타일 배경 + 미세 그라데이션 + 테두리
    const grad = octx.createLinearGradient(0, 0, 0, oh);
    grad.addColorStop(0, tileBg);
    grad.addColorStop(1, `rgb(${Math.max(0, bgRgb[0] - 8)}, ${Math.max(0, bgRgb[1] - 8)}, ${Math.max(0, bgRgb[2] - 8)})`);
    octx.fillStyle = grad;
    octx.fillRect(0, 0, ow, oh);

    octx.strokeStyle = tileBorder;
    octx.lineWidth = 2;
    octx.strokeRect(1, 1, ow - 2, oh - 2);

    // 옛 숫자가 있었다면 정확히 같은 위치·서체로 그리기
    if (prevValue !== null && !corners) {
      octx.fillStyle = numColor;
      octx.textAlign = 'center';
      octx.textBaseline = 'middle';
      octx.font = `${fontWeight} ${fontSize}px ${fontFamily}`;
      octx.fillText(String(prevValue), ow / 2, oh / 2 + fontSize * 0.04);
    }

    // 2. 14x14 그리드로 조각 샘플링 (최대 이동 거리가 캔버스 내부에 여유 있게 머물도록 설계)
    const img = octx.getImageData(0, 0, ow, oh).data;
    const cellW = tw / GRID;
    const cellH = th / GRID;
    const shards: Shard[] = [];

    for (let r = 0; r < GRID; r++) {
      for (let c = 0; c < GRID; c++) {
        const px = Math.min(ow - 1, Math.floor(((c + 0.5) / GRID) * ow));
        const py = Math.min(oh - 1, Math.floor(((r + 0.5) / GRID) * oh));
        const idx = (py * ow + px) * 4;
        const sr = img[idx];
        const sg = img[idx + 1];
        const sb = img[idx + 2];

        const diff = Math.abs(sr - bgRgb[0]) + Math.abs(sg - bgRgb[1]) + Math.abs(sb - bgRgb[2]);
        const isGlyph = diff > 55;

        const seed = r * 31 + c * 17 + value * 13 + (prevValue ?? 0) * 7;
        const n1 = hash01(seed);
        const n2 = hash01(seed + 97);
        const n3 = hash01(seed + 193);

        if (mode === 'sandfall') {
          // 원래 위치에서 짧게(≈ 0.35~0.45 타일 높이)만 내려가며 깔끔하게 소멸
          const rowProgress = (GRID - 1 - r) / (GRID - 1);
          const delay = rowProgress * 0.32 + n1 * 0.1;
          shards.push({
            ox: c * cellW,
            oy: r * cellH,
            w: cellW + 0.7,
            h: cellH + 0.7,
            delay,
            vx: (n2 - 0.5) * tw * 0.14,
            vy: th * (0.04 + n3 * 0.08),
            gravity: th * (0.48 + n1 * 0.22),
            spin: (n2 - 0.5) * 2.2,
            swirl: 0,
            r: sr,
            g: sg,
            b: sb,
            isGlyph,
          });
        } else if (mode === 'shatter') {
          // 원래 위치에서 짧게(≈ 0.22~0.32 타일 너비)만 퍼지며 소멸
          const nx = (c + 0.5) / GRID - 0.5;
          const ny = (r + 0.5) / GRID - 0.5;
          const dist = Math.hypot(nx, ny) || 0.01;
          const angle = Math.atan2(ny, nx) + (n1 - 0.5) * 0.36;
          const speed = tw * (0.12 + dist * 0.24 + n2 * 0.1);
          const delay = dist * 0.14 + n3 * 0.06;
          shards.push({
            ox: c * cellW,
            oy: r * cellH,
            w: cellW + 0.7,
            h: cellH + 0.7,
            delay,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - th * 0.02,
            gravity: th * 0.16,
            spin: (n2 > 0.5 ? 1 : -1) * (1.8 + n3 * 3.6),
            swirl: 0,
            r: sr,
            g: sg,
            b: sb,
            isGlyph,
          });
        } else {
          // implode: 바깥쪽 테두리부터 타일 정중앙으로 소용돌이치며 빨려 들어가 소멸
          const nx = (c + 0.5) / GRID - 0.5;
          const ny = (r + 0.5) / GRID - 0.5;
          const dist = Math.hypot(nx, ny);
          const maxDist = Math.SQRT1_2;
          const outerFirst = Math.max(0, 1 - dist / maxDist); // 바깥(0) -> 중앙(1)
          const delay = outerFirst * 0.24 + n3 * 0.08;
          shards.push({
            ox: c * cellW,
            oy: r * cellH,
            w: cellW + 0.7,
            h: cellH + 0.7,
            delay,
            vx: 0,
            vy: 0,
            gravity: 0,
            spin: (n2 > 0.5 ? 1 : -1) * (2.4 + n3 * 3.8),
            swirl: (n1 > 0.5 ? 1 : -1) * (0.28 + n2 * 0.22),
            r: sr,
            g: sg,
            b: sb,
            isGlyph,
          });
        }
      }
    }

    const duration = climax ? 1420 : 620;
    const startTime = performance.now();
    const edgeBand = Math.max(12, tw * 0.22);
    const centerX = offX + tw * 0.5;
    const centerY = offY + th * 0.5;
    let raf = 0;

    const draw = (now: number) => {
      const u = Math.min(1, (now - startTime) / duration);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        const local = Math.max(0, (u - s.delay) / (1 - s.delay));

        if (local <= 0) {
          ctx.fillStyle = `rgb(${s.r}, ${s.g}, ${s.b})`;
          ctx.fillRect(offX + s.ox, offY + s.oy, s.w, s.h);
          continue;
        }

        if (local >= 1) continue;

        let x: number;
        let y: number;
        let scale: number;

        if (mode === 'implode') {
          const t = local * local * (3 - 2 * local); // smoothstep
          const sx = offX + s.ox + s.w * 0.5;
          const sy = offY + s.oy + s.h * 0.5;
          const dx = centerX - sx;
          const dy = centerY - sy;
          const arc = Math.sin(t * Math.PI) * s.swirl;
          x = sx + dx * t - dy * arc;
          y = sy + dy * t + dx * arc;
          scale = 1 - t * 0.85;
        } else {
          x = offX + s.ox + s.w * 0.5 + s.vx * local;
          y = offY + s.oy + s.h * 0.5 + s.vy * local + 0.5 * s.gravity * local * local;
          scale = mode === 'sandfall' ? 1 - local * 0.45 : 1 - local * 0.55;
        }

        const minEdge = Math.min(x, cw - x, y, ch - y);
        const edgeFade = Math.max(0, Math.min(1, minEdge / edgeBand));
        const timeFade = Math.max(0, 1 - Math.pow(local, 1.15));
        const alpha = timeFade * edgeFade;
        if (alpha <= 0.01) continue;

        const tint = s.isGlyph ? local * 0.55 : local * 0.25;
        const cr = Math.round(lerp(s.r, accentRgb[0], tint));
        const cg = Math.round(lerp(s.g, accentRgb[1], tint));
        const cb = Math.round(lerp(s.b, accentRgb[2], tint));

        ctx.save();
        ctx.translate(x, y);
        ctx.rotate(s.spin * local);
        ctx.fillStyle = `rgba(${cr}, ${cg}, ${cb}, ${alpha.toFixed(3)})`;
        const dw = s.w * scale;
        const dh = s.h * scale;
        ctx.fillRect(-dw * 0.5, -dh * 0.5, dw, dh);
        ctx.restore();
      }

      if (u < 1) {
        raf = requestAnimationFrame(draw);
      } else {
        ctx.clearRect(0, 0, cw, ch);
      }
    };

    raf = requestAnimationFrame(draw);
    return () => cancelAnimationFrame(raf);
  }, [prevValue, value, by, climax, corners, mode]);

  return (
    <span ref={rootRef} className={cls('pfx pfx-collapse', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      {/* 아래 레이어: 이미 안착해 있는 신규 숫자 */}
      {!corners && <span className="pfx-collapse-new">{value}</span>}
      {/* 위 레이어: 옛 타일 전체를 덮고 있다가 입자로 쪼개져 떨어지는 캔버스 */}
      <canvas ref={canvasRef} className="pfx-collapse-canvas" />
    </span>
  );
}

export function SandfallEffect(props: PlaceEffectProps) {
  return <TileCollapseEffect {...props} mode="sandfall" />;
}

export function ShatterEffect(props: PlaceEffectProps) {
  return <TileCollapseEffect {...props} mode="shatter" />;
}

export function ImplodeEffect(props: PlaceEffectProps) {
  return <TileCollapseEffect {...props} mode="implode" />;
}
