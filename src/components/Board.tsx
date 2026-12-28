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
  const canPreview = showPreview && armed && armedCardValue !== null;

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
            return (
              <Tile
                key={i}
                index={i}
                value={v}
                pulse={
                  p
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
                disabled={!interactive}
                onClick={() => onTile(i)}
              />
            );
          })}

          {/* 승리 3칸을 관통하는 SVG 황금 라인 */}
          {state.winLines.length > 0 && (
            <svg key={`wl-${state.seq}`} className="win-lines-svg" viewBox="0 0 100 100" aria-hidden>
              {state.winLines.map((line, idx) => {
                const [x1, y1] = tileCenter(line[0]);
                const [x2, y2] = tileCenter(line[line.length - 1]);
                return (
                  <g key={idx}>
                    <line x1={x1} y1={y1} x2={x2} y2={y2} className="win-beam-glow" />
                    <line x1={x1} y1={y1} x2={x2} y2={y2} className="win-beam" />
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
        </div>
      </div>
    </div>
  );
}
