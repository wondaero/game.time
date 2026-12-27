import { useEffect } from 'react';
import { playCardSelect } from '../audio/sound';
import { difficultyLabel } from '../game/ai';
import type { MatchRecord } from '../storage/history';
import { cls } from '../util';
import { IconPlay, IconTrash, IconX } from './Icons';

interface Props {
  records: MatchRecord[];
  onSelect: (record: MatchRecord) => void;
  onDelete: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

function formatWhen(ts: number): string {
  const diff = Date.now() - ts;
  if (diff < 60_000) return '방금 전';
  if (diff < 3_600_000) return `${Math.floor(diff / 60_000)}분 전`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)}시간 전`;
  const d = new Date(ts);
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const mi = String(d.getMinutes()).padStart(2, '0');
  return `${mm}/${dd} ${hh}:${mi}`;
}

export function HistoryModal({ records, onSelect, onDelete, onClearAll, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="history-title" onClick={onClose}>
      <div className="modal-sheet history-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">ARCHIVE · 최근 20판</p>
            <h2 id="history-title">기보함</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="기보함 닫기">
            <IconX />
          </button>
        </header>

        <div className="modal-body history-body">
          {records.length === 0 ? (
            <div className="history-empty">
              <p>아직 저장된 대국 기보가 없습니다.</p>
              <small>대국을 끝내면 자동으로 기록되어 언제든 복기할 수 있습니다.</small>
            </div>
          ) : (
            <div className="history-list">
              {records.map((rec) => {
                const isPractice = rec.mode.kind === 'practice';
                const outcomeTag = rec.draw
                  ? { label: '무승부', cls: 'draw' }
                  : isPractice
                    ? rec.winner === 0
                      ? { label: '승리', cls: 'win' }
                      : { label: '패배', cls: 'lose' }
                    : { label: `${rec.winner === 0 ? '1P' : '2P'} 승`, cls: 'local' };

                const modeTitle =
                  rec.mode.kind === 'practice'
                    ? `AI · ${difficultyLabel(rec.mode.difficulty)}`
                    : '둘이서 한 폰으로';

                return (
                  <div key={rec.id} className="history-row">
                    <button
                      type="button"
                      className="history-open"
                      onClick={() => {
                        playCardSelect();
                        onSelect(rec);
                      }}
                    >
                      <span className={cls('history-badge', outcomeTag.cls)}>{outcomeTag.label}</span>
                      <span className="history-info">
                        <strong>{modeTitle}</strong>
                        <small>
                          {rec.moveCount}수
                          {rec.winSummary.length > 0 ? ` · ${rec.winSummary[0]}` : ''}
                          {' · '}
                          {formatWhen(rec.createdAt)}
                        </small>
                      </span>
                      <span className="history-play-ic" aria-hidden>
                        <IconPlay size={14} />
                      </span>
                    </button>
                    <button
                      type="button"
                      className="history-del"
                      aria-label={`${modeTitle} 기보 삭제`}
                      title="삭제"
                      onClick={() => {
                        playCardSelect();
                        onDelete(rec.id);
                      }}
                    >
                      <IconTrash size={14} />
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        <footer className="modal-foot history-foot">
          {records.length > 0 && (
            <button
              type="button"
              className="text-danger-btn"
              onClick={() => {
                playCardSelect();
                onClearAll();
              }}
            >
              전체 비우기
            </button>
          )}
          <button type="button" className="btn-secondary" onClick={onClose}>
            닫기
          </button>
        </footer>
      </div>
    </div>
  );
}
