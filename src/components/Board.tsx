import type { CSSProperties } from 'react';
import { addClock, SIZE, type GameState } from '../game/engine';
import { PLACE_SKINS, SYSTEM_WARP_EFFECT } from '../skins/effects';
import type { Skin } from '../skins/types';
import { cls } from '../util';
import { Tile } from './Tile';

interface Props {
  state: GameState;
  interactive: boolean;
  armed: boolean;
  /** 선택된 카드의 숫자 (미리보기 옵션용) */
  armedCardValue?: number | null;
  showPreview?: boolean;
  onTile: (idx: number) => void;
  /** AI 가 보고 있는 칸 */
  glance?: number | null;
  aiming?: boolean;
  /** AI 결정타 슬로우 조준 여부 */
  climaxAim?: boolean;
  /** 마지막 승리 수 슬로우모션 하이라이트 연출 */
  climax?: boolean;
  /** 플레이어별 착수 이펙트 스킨 플러그인 */
  placeSkin?: [Skin, Skin];
  /** 가이드 모드: 즉시 승리 가능한 타일 */
  guideWinTiles?: Set<number>;
  /** 가이드 모드: 위험한 타일 (상대 위협 또는 자살 수) */
  guideDangerTiles?: Set<number>;
  /** 승자의 승리 효과 클래스 */
  winFx?: string;
  /** 2인 모드: 트럼프 카드식 양방향 숫자 */
  corners?: boolean;
}

const DEFAULT_PLACE_SKIN = PLACE_SKINS[0];

/** 승리 타일 1칸당 폭발하는 12개 파티클 궤적 (3칸 완성 시 36개 버스트) */
const WIN_BURST_VECTORS = Array.from({ length: 12 }, (_, i) => ({
  angle: i * 30 + ((i * 19) % 13) - 6,
  dist: 58 + ((i * 27) % 44),
  delay: (i % 4) * 45,
  scale: 0.72 + ((i * 17) % 4) * 0.16,
  shape: i % 3 === 0 ? 'star' : i % 3 === 1 ? 'spark' : 'dot',
}));

/** 5x5 그리드 타일 인덱스의 SVG(0~100) 중심 좌표 */
function tileCenter(idx: number): [number, number] {
  const pad = 2.2;
  const span = 100 - pad * 2;
  const r = Math.floor(idx / SIZE);
  const c = idx % SIZE;
  return [pad + ((c + 0.5) / SIZE) * span, pad + ((r + 0.5) / SIZE) * span];
}

export function Board({
  state,
  interactive,
  armed,
  armedCardValue = null,
  showPreview = false,
  onTile,
  glance = null,
  aiming = false,
  climaxAim = false,
  climax = false,
  placeSkin = [DEFAULT_PLACE_SKIN, DEFAULT_PLACE_SKIN],
  guideWinTiles,
  guideDangerTiles,
  winFx = '',
  corners = false,
}: Props) {
  const winTiles = Array.from(new Set(state.winLines.flat()));
  const winSet = new Set(winTiles);
  const placed = new Map(state.placements.map((p) => [p.tileIdx, p]));
  const isEraseArmed = armed && armedCardValue === 0;
  const hasFilledTile = state.board.some((v) => v !== null);
  const canPreview = showPreview && armed && armedCardValue !== null && !isEraseArmed;

  return (
    <div className="board-wrap">
      <div className={cls('bezel', climax && 'climax-bezel')}>
        {/* 베젤 외곽 12/3/6/9 시계 눈금 */}
        <span className="bezel-mark m12" aria-hidden />
        <span className="bezel-mark m3" aria-hidden />
        <span className="bezel-mark m6" aria-hidden />
        <span className="bezel-mark m9" aria-hidden />

        <div
          className={cls(
            'board',
            armed && 'armed',
            isEraseArmed && 'erase-armed',
            (state.winner !== null || state.draw) && 'over',
            climax && 'climax',
            winFx,
            corners && 'corners',
            corners && state.winner === null && !state.draw && `turn-${state.turn}`,
          )}
        >
          {state.board.map((v, i) => {
            const p = placed.get(i);
            const previewValue = canPreview ? addClock(v, armedCardValue!) : null;
            const guide: 'win' | 'danger' | null = guideWinTiles?.has(i)
              ? 'win'
              : guideDangerTiles?.has(i)
                ? 'danger'
                : null;
            const tileDisabled = !interactive || (isEraseArmed && hasFilledTile && v === null);
            return (
              <Tile
                key={i}
                index={i}
                value={v}
                pulse={
                  p && p.added !== 0
                    ? {
                        key: state.seq,
                        prevValue: p.prevValue,
                        added: p.added,
                        system: p.by === 'system',
                        by: p.by,
                        skin: p.by === 'system' ? SYSTEM_WARP_EFFECT : placeSkin[p.by],
                      }
                    : null
                }
                win={winSet.has(i)}
                climax={climax}
                corners={corners}
                previewValue={previewValue}
                guide={guide}
                look={glance === i ? (aiming ? (climaxAim ? 'climax-aim' : 'aim') : 'glance') : null}
                disabled={tileDisabled}
                onClick={() => onTile(i)}
              />
            );
          })}

          {/* 승리 3칸을 관통하는 SVG 황금 라인 (크레이지 토러스 경계 순환 시 포털 분절선 처리) */}
          {state.winLines.length > 0 && (
            <svg key={`wl-${state.seq}`} className="win-lines-svg" viewBox="0 0 100 100" aria-hidden>
              {state.winLines.map((line, idx) => {
                const segs: [number, number, number, number][] = [];
                for (let s = 0; s < line.length - 1; s++) {
                  const u = line[s];
                  const v = line[s + 1];
                  const [x1, y1] = tileCenter(u);
                  const [x2, y2] = tileCenter(v);
                  const r1 = Math.floor(u / SIZE), c1 = u % SIZE;
                  const r2 = Math.floor(v / SIZE), c2 = v % SIZE;
                  if (Math.abs(r2 - r1) <= 1 && Math.abs(c2 - c1) <= 1) {
                    segs.push([x1, y1, x2, y2]);
                  } else {
                    const dr = ((r2 - r1 + SIZE + 1) % SIZE) - 1;
                    const dc = ((c2 - c1 + SIZE + 1) % SIZE) - 1;
                    segs.push([x1, y1, x1 + dc * 11, y1 + dr * 11]);
                    segs.push([x2 - dc * 11, y2 - dr * 11, x2, y2]);
                  }
                }
                return (
                  <g key={idx}>
                    {segs.map(([x1, y1, x2, y2], k) => (
                      <g key={k}>
                        <line x1={x1} y1={y1} x2={x2} y2={y2} className="win-beam-glow" />
                        <line x1={x1} y1={y1} x2={x2} y2={y2} className="win-beam" />
                      </g>
                    ))}
                  </g>
                );
              })}
            </svg>
          )}

          {/* 승리 3칸 클라이맥스 황금 파티클 버스트 */}
          {winTiles.length > 0 && (
            <div key={`wp-${state.seq}`} className={cls('win-particles-layer', climax && 'climax')} aria-hidden>
              {winTiles.map((tileIdx, order) => {
                const [cx, cy] = tileCenter(tileIdx);
                const waveDelay = order * 110;
                return (
                  <span
                    key={tileIdx}
                    className="win-burst-origin"
                    style={{ left: `${cx}%`, top: `${cy}%` }}
                  >
                    {WIN_BURST_VECTORS.map((v, k) => (
                      <i
                        key={k}
                        className={cls('win-p', v.shape, k % 2 === 0 && 'alt')}
                        style={
                          {
                            '--wa': `${v.angle}deg`,
                            '--wd': `${v.dist}px`,
                            '--wdelay': `${waveDelay + v.delay}ms`,
                            '--ws': v.scale,
                          } as CSSProperties
                        }
                      />
                    ))}
                  </span>
                );
              })}
            </div>
          )}

          {/* 보드 상단 중앙 고정 핀조명 스윕 오버레이 (place.spotlight) */}
          {(() => {
            const spot = state.placements.find(
              (p) => p.by !== 'system' && placeSkin[p.by]?.id === 'place.spotlight',
            );
            if (!spot || spot.by === 'system') return null;
            const fromBottom = corners && spot.by === 1;
            const ox = 50;
            const oy = fromBottom ? 118 : -18;
            const [tx, ty] = tileCenter(spot.tileIdx);
            const dx = tx - ox;
            const dy = fromBottom ? oy - ty : ty - oy;
            const dist = Math.hypot(dx, dy);
            const targetDeg = ((fromBottom ? 1 : -1) * Math.atan2(dx, dy) * 180) / Math.PI;
            const startDeg = fromBottom ? (tx >= 50 ? -34 : 34) : tx >= 50 ? 34 : -34;
            const gradId = `board-spot-grad-${state.seq}`;
            const poolId = `board-spot-pool-${state.seq}`;
            const maskId = `board-spot-mask-${state.seq}`;
            const blurId = `board-spot-blur-${state.seq}`;
            const lampId = `board-spot-lamp-${state.seq}`;
            const isP2 = spot.by === 1;
            const dir = fromBottom ? -1 : 1;
            const lensY = oy + dir * 4.2;
            const beamEndY = oy + dir * (dist + 8);
            const beamPoints = `${ox - 2.6},${lensY} ${ox + 2.6},${lensY} ${ox + 18.5},${beamEndY} ${ox - 18.5},${beamEndY}`;
            const beamStyle = {
              transformOrigin: `${ox}px ${oy}px`,
              '--spot-start': `${startDeg}deg`,
              '--spot-target': `${targetDeg}deg`,
            } as CSSProperties;
            return (
              <svg
                key={`spot-${state.seq}`}
                className={cls('board-spotlight-svg', `by-${spot.by}`, climax && 'climax')}
                viewBox="0 0 100 100"
                aria-hidden
              >
                <defs>
                  <filter id={blurId} x="-30%" y="-30%" width="160%" height="160%">
                    <feGaussianBlur stdDeviation="2.4" />
                  </filter>
                  <linearGradient id={lampId} x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#2b303a" />
                    <stop offset="35%" stopColor="#6c7587" />
                    <stop offset="70%" stopColor="#3c4352" />
                    <stop offset="100%" stopColor="#1b1f27" />
                  </linearGradient>
                  <linearGradient
                    id={gradId}
                    x1="0%"
                    y1={fromBottom ? '100%' : '0%'}
                    x2="0%"
                    y2={fromBottom ? '0%' : '100%'}
                  >
                    <stop offset="0%" stopColor={isP2 ? '#d7faff' : '#fff8dc'} stopOpacity="0.58" />
                    <stop offset="28%" stopColor={isP2 ? '#a0eeff' : '#fff0c0'} stopOpacity="0.32" />
                    <stop offset="86%" stopColor={isP2 ? '#82e4fc' : '#ffe8a8'} stopOpacity="0.5" />
                    <stop offset="100%" stopColor={isP2 ? '#82e4fc' : '#ffe8a8'} stopOpacity="0" />
                  </linearGradient>
                  <radialGradient id={poolId} cx="50%" cy="50%" r="50%">
                    <stop offset="0%" stopColor={isP2 ? '#ebfdff' : '#fffce8'} stopOpacity="0.62" />
                    <stop offset="46%" stopColor={isP2 ? '#87e8fc' : '#ffebac'} stopOpacity="0.34" />
                    <stop offset="72%" stopColor={isP2 ? '#5fcdf2' : '#ffda82'} stopOpacity="0.1" />
                    <stop offset="100%" stopColor={isP2 ? '#5fc8f0' : '#ffd278'} stopOpacity="0" />
                  </radialGradient>
                  {/* 핀조명 영역(빔 + 원형 풀)만 구멍을 뚫어 밝게 남기고 나머지는 어둡게 가리는 전체 화면 마스크 */}
                  <mask id={maskId}>
                    <rect x="-250" y="-250" width="600" height="600" fill="white" />
                    <g className="board-spot-beam-group" style={beamStyle} filter={`url(#${blurId})`}>
                      <polygon points={beamPoints} fill="black" />
                    </g>
                    <g
                      className="board-spot-pool-group"
                      style={{ transformOrigin: `${tx}px ${ty}px` } as CSSProperties}
                      filter={`url(#${blurId})`}
                    >
                      <circle cx={tx} cy={ty} r="18.5" fill="black" />
                    </g>
                  </mask>
                </defs>

                {/* 핀조명 외 전체 화면 암전 레이어 (일반 수 52%, 결정타 80%, 도달 후 조명과 함께 꺼짐) */}
                <rect
                  x="-250"
                  y="-250"
                  width="600"
                  height="600"
                  className="board-spot-dim"
                  mask={`url(#${maskId})`}
                />

                {/* 상단 중앙에서 반대쪽→목표 칸으로 훑고 락온되는 원뿔 빔 */}
                <g className="board-spot-beam-group board-spot-lit" style={beamStyle}>
                  <polygon points={beamPoints} fill={`url(#${gradId})`} />
                </g>

                {/* 빔이 락온되는 순간 목표 타일을 덮는 원형 스포트라이트 풀 (~2칸 지름) */}
                <g
                  className="board-spot-pool-group board-spot-lit"
                  style={{ transformOrigin: `${tx}px ${ty}px` } as CSSProperties}
                >
                  <circle cx={tx} cy={ty} r="19" fill={`url(#${poolId})`} />
                  <circle
                    cx={tx}
                    cy={ty}
                    r="14.5"
                    fill="none"
                    stroke={isP2 ? 'rgba(180,244,255,0.68)' : 'rgba(255,242,198,0.68)'}
                    strokeWidth="0.65"
                  />
                </g>

                {/* 핀조명 본체(기계/트러스 브래킷 + 빔과 함께 회전하는 램프 헤드 & 발광 렌즈) */}
                <g className="board-spot-rig">
                  {/* 고정 마운트 브래킷 */}
                  <rect
                    x={ox - 5.5}
                    y={fromBottom ? oy + 2.2 : oy - 4.4}
                    width="11"
                    height="2.2"
                    rx="0.9"
                    fill="#3a4150"
                    stroke="#6f798d"
                    strokeWidth="0.4"
                  />
                  {/* 회전하는 핀조명 하우징 & 렌즈 */}
                  <g className="board-spot-beam-group" style={beamStyle}>
                    {/* 본체 원통 + 후드 */}
                    <path
                      d={
                        fromBottom
                          ? `M${ox - 2.4},${oy + 2.5} L${ox + 2.4},${oy + 2.5} L${ox + 3.6},${lensY} L${ox - 3.6},${lensY} Z`
                          : `M${ox - 2.4},${oy - 2.5} L${ox + 2.4},${oy - 2.5} L${ox + 3.6},${lensY} L${ox - 3.6},${lensY} Z`
                      }
                      fill={`url(#${lampId})`}
                      stroke="#8994aa"
                      strokeWidth="0.45"
                      strokeLinejoin="round"
                    />
                    {/* 측면 회전 피벗 나사 */}
                    <circle cx={ox} cy={oy} r="1.15" fill="#9ea8bc" stroke="#1e222b" strokeWidth="0.4" />
                    {/* 전면 발광 렌즈 */}
                    <ellipse
                      cx={ox}
                      cy={lensY}
                      rx="3.1"
                      ry="1.05"
                      fill={isP2 ? '#d8fbff' : '#fff8d6'}
                    />
                  </g>
                </g>
              </svg>
            );
          })()}
        </div>
      </div>
    </div>
  );
}
