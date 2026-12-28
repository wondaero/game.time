import type { CSSProperties } from 'react';
import type { Player } from '../game/engine';
import type { Skin } from '../skins/types';
import { cls } from '../util';
import { TimerBar } from './TimerBar';

interface Props {
  player: Player;
  active: boolean;
  controllable: boolean;
  selected: number | null;
  onSelect: (idx: number) => void;
  timerRunning: boolean;
  turnStartedAt: number;
  turnDuration: number;
  flipped?: boolean;
  status?: string;
  result?: 'win' | 'lose' | 'draw' | null;
  /** 이 플레이어가 장착한 카드 스킨 */
  cardSkin?: Skin;
  /** 가이드 모드: 이번 턴에 즉시 승리 가능한 카드 인덱스들 */
  winningCards?: Set<number>;
  /** 0 = 1P(호박색), 1 = 2P/AI(청록) */
  seat: 0 | 1;
}

export function PlayerPanel(p: Props) {
  const Ornament = p.cardSkin?.Ornament;
  const cardVars = p.cardSkin?.vars as CSSProperties | undefined;

  return (
    <section
      className={cls('panel', `p${p.seat}`, p.active && 'active', p.flipped && 'flipped', p.result)}
      aria-label={p.player.name}
    >
      <header className="panel-head">
        <div className="panel-id">
          <span className="seat-dot" aria-hidden />
          <h2>{p.player.name}</h2>
          {p.status && <span className="status-chip">{p.status}</span>}
        </div>
        <TimerBar startedAt={p.turnStartedAt} running={p.timerRunning} duration={p.turnDuration} />
      </header>
      <div className="hand" role="group" aria-label={`${p.player.name} 카드`}>
        {p.player.hand.map((n, i) => {
          const cardKey = p.player.handIds?.[i] ?? `${i}:${n}`;
          const isSelected = p.active && p.selected === i;
          const isWinHint = Boolean(p.controllable && p.winningCards?.has(i));
          return (
            <button
              type="button"
              key={cardKey}
              style={cardVars}
              className={cls('card', p.cardSkin?.className, isSelected && 'selected', isWinHint && 'guide-win-card')}
              disabled={!p.controllable}
              aria-pressed={isSelected}
              aria-label={`카드 ${i + 1}: 숫자 ${n}${isWinHint ? ' (승리 가능)' : ''}`}
              onClick={() => p.onSelect(i)}
            >
              {Ornament && <Ornament value={n} selected={isSelected} />}
              {isWinHint && <span className="card-win-tag" aria-hidden>승리</span>}
              <span className="card-corner tl" aria-hidden>{n}</span>
              <span className="card-value">{n}</span>
              <span className="card-corner br" aria-hidden>{n}</span>
              {p.controllable && !p.flipped && (
                <kbd className="card-key" aria-hidden>{i + 1}</kbd>
              )}
            </button>
          );
        })}
      </div>
    </section>
  );
}
