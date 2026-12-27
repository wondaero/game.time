import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

/**
 * 스플릿-플랩 시계 이펙트 (legacy effect3 진화판)
 * 공항/기차역 플립 시계처럼 이전 숫자가 3D로 접히며 새 숫자가 찰칵 떨어진다.
 */
export function SplitFlapEffect({ prevValue, value, by, climax, corners }: PlaceEffectProps) {
  if (corners) {
    return (
      <span className={cls('pfx pfx-flap corners', `by-${by}`, climax && 'climax')} aria-hidden>
        <span className="pfx-flap-hinge" />
      </span>
    );
  }

  return (
    <span className={cls('pfx pfx-flap', `by-${by}`, climax && 'climax')} aria-hidden>
      <span className="pfx-flap-old">{prevValue ?? '·'}</span>
      <span className="pfx-flap-new">{value}</span>
      <span className="pfx-flap-hinge" />
    </span>
  );
}
