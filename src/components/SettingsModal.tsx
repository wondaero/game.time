import { useEffect } from 'react';
import { playCardSelect } from '../audio/sound';
import type { TurnDurationOption, UserPrefs } from '../storage/prefs';
import { cls } from '../util';
import { IconX } from './Icons';

interface Props {
  prefs: UserPrefs;
  onUpdate: (patch: Partial<UserPrefs>) => void;
  onClose: () => void;
}

const TURN_OPTIONS: { value: TurnDurationOption; label: string }[] = [
  { value: 30_000, label: '30초' },
  { value: 60_000, label: '60초' },
  { value: 0, label: '무제한' },
];

export function SettingsModal({ prefs, onUpdate, onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="settings-title" onClick={onClose}>
      <div className="modal-sheet settings-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">PREFERENCES</p>
            <h2 id="settings-title">설정</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="설정 닫기">
            <IconX />
          </button>
        </header>

        <div className="modal-body settings-body">
          <div className="setting-row">
            <div>
              <strong>효과음</strong>
              <small>시계 초침과 타일 차임 사운드</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={!prefs.muted}
              className={cls('switch', !prefs.muted && 'on')}
              onClick={() => {
                const nextMuted = !prefs.muted;
                onUpdate({ muted: nextMuted });
                if (!nextMuted) {
                  setTimeout(() => playCardSelect(), 20);
                }
              }}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="setting-row">
            <div>
              <strong>시계 덧셈 미리보기</strong>
              <small>카드를 선택하면 보드 칸의 결과 숫자를 미리 표시</small>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={prefs.showPreview}
              className={cls('switch', prefs.showPreview && 'on')}
              onClick={() => {
                playCardSelect();
                onUpdate({ showPreview: !prefs.showPreview });
              }}
            >
              <span className="switch-thumb" />
            </button>
          </div>

          <div className="setting-row stacked">
            <div>
              <strong>한 턴 제한 시간</strong>
              <small>연습·2인 모드에 즉시 적용됩니다</small>
            </div>
            <div className="segmented">
              {TURN_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={cls('seg-btn', prefs.turnMs === opt.value && 'active')}
                  onClick={() => {
                    playCardSelect();
                    onUpdate({ turnMs: opt.value });
                  }}
                >
                  {opt.label}
                </button>
              ))}
            </div>
          </div>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn-primary full" onClick={onClose}>
            완료
          </button>
        </footer>
      </div>
    </div>
  );
}
