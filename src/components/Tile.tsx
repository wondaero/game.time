import type { Cell } from '../game/engine';
import type { Skin } from '../skins/types';
import { cls } from '../util';

export interface Pulse {
  key: number;
  prevValue: Cell;
  added: number;
  system: boolean;
  /** 놓은 사람의 place 스킨 플러그인 */
  skin: Skin;
  /** 놓은 사람 (색 구분용) */
  by: 0 | 1 | 'system';
}

interface Props {
  index: number;
  value: Cell;
  pulse: Pulse | null;
  win: boolean;
  climax?: boolean;
  look: 'glance' | 'aim' | 'climax-aim' | null;
  /** 초보자 옵션 ON + 카드 선택 시 결과 숫자 미리보기 */
  previewValue: number | null;
  /** 가이드 모드: 공격 가능('win') 또는 위험('danger') 표시 */
  guide?: 'win' | 'danger' | null;
  /** 2인 모드: 트럼프 카드식 양방향 숫자 */
  corners: boolean;
  disabled: boolean;
  onClick: () => void;
}

export function Tile({
  index,
  value,
  pulse,
  win,
  climax = false,
  look,
  previewValue,
  guide = null,
  corners,
  disabled,
  onClick,
}: Props) {
  /** 거꾸로 보면 헷갈리는 숫자 (6·9 밑줄) */
  const amb = value === 6 || value === 9;
  const isLastMove = pulse !== null;
  const Effect = pulse?.skin.Effect;
  const effectHandlesNumber = Boolean(Effect && pulse?.skin.replacesNumber && !corners && value !== null);

  return (
    <button
      type="button"
      className={cls(
        'tile',
        value !== null && 'filled',
        win && 'win',
        isLastMove && 'last-move',
        pulse?.system && 'system',
        pulse && !pulse.system && `by-${pulse.by}`,
        pulse?.skin.className,
        look,
        guide && `guide-${guide}`,
        previewValue !== null && 'has-preview',
      )}
      disabled={disabled}
      onClick={onClick}
      aria-label={`${Math.floor(index / 5) + 1}행 ${(index % 5) + 1}열: ${value ?? '빈칸'}${previewValue !== null ? `, 놓으면 ${previewValue}` : ''}${guide === 'win' ? ', 승리 가능' : guide === 'danger' ? ', 위험' : ''}`}
    >
      {corners ? (
        <>
          <span className="corner tl">
            <span key={pulse?.key ?? 'n'} className={cls('num', pulse && 'pop', amb && 'amb')}>
              {value ?? ''}
            </span>
          </span>
          <span className="corner br">
            <span key={pulse?.key ?? 'n'} className={cls('num', pulse && 'pop', amb && 'amb')}>
              {value ?? ''}
            </span>
          </span>
        </>
      ) : (
        !effectHandlesNumber && (
          <span key={pulse?.key ?? 'n'} className={cls('num', pulse && 'pop')}>
            {value ?? ''}
          </span>
        )
      )}

      {/* 플러그인 착수 이펙트 컴포넌트 */}
      {pulse && Effect && value !== null && (
        <Effect
          key={`fx-${pulse.key}-${pulse.skin.id}`}
          prevValue={pulse.prevValue}
          added={pulse.added}
          value={value}
          by={pulse.by}
          climax={climax}
          corners={corners}
        />
      )}

      {/* 가이드 배지 (승리 / 위험) */}
      {guide && !win && (
        <span className={cls('tile-guide-tag', guide)} aria-hidden>
          {guide === 'win' ? '승리' : '위험'}
        </span>
      )}

      {/* 직전 수 영구 마커 */}
      {isLastMove && !win && (
        <span className={cls('last-pip', pulse.system ? 'system' : `by-${pulse.by}`)} aria-hidden />
      )}

      {/* 방금 더해진 값 플로팅 표시 */}
      {pulse && (
        <span
          key={`f${pulse.key}-${pulse.skin.id}`}
          className={cls('float', corners && pulse.by === 1 && 'float-flipped')}
          aria-hidden
        >
          {pulse.system ? '✦' : `+${pulse.added}`}
        </span>
      )}

      {/* 초보자용 시계 합산 미리보기 */}
      {previewValue !== null && !win && (
        <span className="tile-preview" aria-hidden>
          →{previewValue}
        </span>
      )}
    </button>
  );
}
