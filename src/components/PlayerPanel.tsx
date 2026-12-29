import type { Player } from '../game/engine';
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
  /** 가이드 모드: 이번 턴에 즉시 승리 가능한 카드 인덱스들 */
  winningCards?: Set<number>;
  /** 0 = 1P(호박색), 1 = 2P/AI(청록) */
  seat: 0 | 1;
}

export function PlayerPanel(p: Props) {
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
          const isErase = n === 0;
          const isSelected = p.active && p.selected === i;
          const isWinHint = Boolean(p.controllable && p.winningCards?.has(i));
          return (
            <button
              type="button"
              key={cardKey}
              className={cls('card', isErase && 'erase-card', isSelected && 'selected', isWinHint && 'guide-win-card')}
              disabled={!p.controllable}
              aria-pressed={isSelected}
              aria-label={
                isErase
                  ? `카드 ${i + 1}: 숫자 제거 카드`
                  : `카드 ${i + 1}: 숫자 ${n}${isWinHint ? ' (승리 가능)' : ''}`
              }
              onClick={() => p.onSelect(i)}
            >
              {isWinHint && <span className="card-win-tag" aria-hidden>승리</span>}
              <span className="card-corner tl" aria-hidden>{isErase ? '×' : n}</span>
              <span className="card-value">{isErase ? '×' : n}</span>
              {isErase && <span className="card-erase-sub" aria-hidden>제거</span>}
              <span className="card-corner br" aria-hidden>{isErase ? '×' : n}</span>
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
