import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

/**
 * 숫자 충돌 합체 이펙트 (legacy effect6 진화판)
 * 더하는 숫자(+added)가 기존 숫자(prevValue)로 날아들어 충돌 충격파와 함께 결과 숫자로 융합된다.
 */
export function MergeEffect({ prevValue, added, value, by, climax, corners }: PlaceEffectProps) {
  if (corners) {
    return (
      <span className={cls('pfx pfx-merge corners', `by-${by}`, climax && 'climax')} aria-hidden>
        <span className="pfx-merge-shock" />
      </span>
    );
  }

  return (
    <span className={cls('pfx pfx-merge', `by-${by}`, climax && 'climax')} aria-hidden>
      {prevValue !== null && <span className="pfx-merge-old">{prevValue}</span>}
      <span className="pfx-merge-in">{prevValue !== null ? `+${added}` : value}</span>
      <span className="pfx-merge-shock" />
      <span className="pfx-merge-result">{value}</span>
    </span>
  );
}
