import { useEffect, useRef } from 'react';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

type CollapseMode = 'sandfall' | 'shatter';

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
  /** 픽셀 색상 RGB */
  r: number;
  g: number;
  b: number;
  /** 숫자 픽셀 여부 (살짝 강조) */
  isGlyph: boolean;
}

const GRID = 14; // 14x14 = 196개 입자 (모바일 60fps 최적)
const PAD_LEFT = 0.4;
const PAD_RIGHT = 0.4;
const PAD_TOP = 0.35;
const PAD_BOTTOM = 0.95; // 아래로 쏟아지는 모래 낙하 공간 충분히 확보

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

    // 2. 14x14 그리드로 조각 샘플링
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

        // 배경색과 밝기 차이가 크면 숫자 픽셀로 판정
        const diff = Math.abs(sr - bgRgb[0]) + Math.abs(sg - bgRgb[1]) + Math.abs(sb - bgRgb[2]);
        const isGlyph = diff > 55;

        const seed = r * 31 + c * 17 + value * 13 + (prevValue ?? 0) * 7;
        const n1 = hash01(seed);
        const n2 = hash01(seed + 97);
        const n3 = hash01(seed + 193);

        if (mode === 'sandfall') {
          // 아래 행부터 위 행으로 물결처럼 무너져 내림 (아래쪽이 먼저 쏟아지며 새 타일이 아래→위로 드러남)
          const rowProgress = (GRID - 1 - r) / (GRID - 1); // 0(맨 아래) -> 1(맨 위)
          const delay = rowProgress * 0.34 + n1 * 0.12;
          shards.push({
            ox: c * cellW,
            oy: r * cellH,
            w: cellW + 0.7,
            h: cellH + 0.7,
            delay,
            vx: (n2 - 0.5) * tw * 0.45,
            vy: th * (0.12 + n3 * 0.25),
            gravity: th * (1.75 + n1 * 0.7),
            spin: (n2 - 0.5) * 3.2,
            r: sr,
            g: sg,
            b: sb,
            isGlyph,
          });
        } else {
          // shatter: 중심 충격파에서 사방으로 산산조각 비산
          const nx = (c + 0.5) / GRID - 0.5;
          const ny = (r + 0.5) / GRID - 0.5;
          const dist = Math.hypot(nx, ny) || 0.01;
          const angle = Math.atan2(ny, nx) + (n1 - 0.5) * 0.48;
          const speed = tw * (0.55 + dist * 1.15 + n2 * 0.45);
          const delay = dist * 0.16 + n3 * 0.06;
          shards.push({
            ox: c * cellW,
            oy: r * cellH,
            w: cellW + 0.7,
            h: cellH + 0.7,
            delay,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - th * 0.12,
            gravity: th * 0.75,
            spin: (n2 > 0.5 ? 1 : -1) * (2.5 + n3 * 5.5),
            r: sr,
            g: sg,
            b: sb,
            isGlyph,
          });
        }
      }
    }

    const duration = climax ? 1420 : 640;
    const startTime = performance.now();
    let raf = 0;

    const draw = (now: number) => {
      const u = Math.min(1, (now - startTime) / duration);
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, cw, ch);

      for (let i = 0; i < shards.length; i++) {
        const s = shards[i];
        const local = Math.max(0, (u - s.delay) / (1 - s.delay));

        if (local <= 0) {
          // 아직 무너지지 않은 옛 타일 영역 (완전 불투명하게 새 타일을 덮고 있음)
          ctx.fillStyle = `rgb(${s.r}, ${s.g}, ${s.b})`;
          ctx.fillRect(offX + s.ox, offY + s.oy, s.w, s.h);
          continue;
        }

        if (local >= 1) continue;

        const x = offX + s.ox + s.w * 0.5 + s.vx * local;
        const y = offY + s.oy + s.h * 0.5 + s.vy * local + 0.5 * s.gravity * local * local;
        const alpha = Math.max(0, 1 - Math.pow(local, 1.45));
        const scale = mode === 'sandfall' ? 1 - local * 0.35 : 1 - local * 0.48;

        // 무너지는 순간 가장자리/숫자 입자에 살짝 플레이어 색 광택 혼합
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
