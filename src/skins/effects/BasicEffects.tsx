import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

/**
 * 황동 각인 스탬프 이펙트
 * 묵직한 금속 각인 도장이 위에서 내려찍히듯 착지하며 황금 프레임 잔상을 남긴다.
 */
export function StampEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-stamp', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-stamp-frame" />
      {!corners && <span className="pfx-stamp-num">{value}</span>}
    </span>
  );
}

/**
 * 시계 파동 이펙트
 * 정밀 동심원 파동 2겹이 타일 중심에서 바깥으로 부드럽게 퍼진다.
 */
export function RippleEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-ripple', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-ripple-ring r1" />
      <span className="pfx-ripple-ring r2" />
      {!corners && <span className="pfx-pop-num">{value}</span>}
    </span>
  );
}

/**
 * 탄성 팝 이펙트 (기본)
 */
export function PopEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-pop', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-pop-ring" />
      {!corners && <span className="pfx-pop-num">{value}</span>}
    </span>
  );
}

/**
 * 시간 뒤틀림 (시스템 강제 배치 전용)
 */
export function SystemWarpEffect({ value, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-warp', corners && 'corners')} aria-hidden>
      <span className="pfx-warp-ring" />
      {!corners && <span className="pfx-warp-num">{value}</span>}
    </span>
  );
}
