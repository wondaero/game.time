import type { CSSProperties } from 'react';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

/**
 * 시계침 회전 이펙트 (legacy effect7 진화판)
 * 타일 위에 12시간 황동 다이얼이 떠오르며 시침이 prevValue -> value 로 실제 시계방향 회전한다.
 */
export function ClockworkEffect({ prevValue, added, value, by, climax, corners }: PlaceEffectProps) {
  const startDeg = prevValue === null ? 0 : (prevValue % 12) * 30;
  const endDeg = startDeg + added * 30;
  const style = {
    '--cw-start': `${startDeg}deg`,
    '--cw-end': `${endDeg}deg`,
  } as CSSProperties;

  return (
    <span className={cls('pfx pfx-clockwork', `by-${by}`, climax && 'climax', corners && 'corners')} style={style} aria-hidden>
      <svg className="pfx-cw-dial" viewBox="0 0 64 64">
        <circle cx="32" cy="32" r="27" className="pfx-cw-ring" />
        {Array.from({ length: 12 }, (_, i) => (
          <line
            key={i}
            x1="32"
            y1={i % 3 === 0 ? 7 : 9}
            x2="32"
            y2={i % 3 === 0 ? 13 : 12}
            transform={`rotate(${i * 30} 32 32)`}
            className={i % 3 === 0 ? 'pfx-cw-tick major' : 'pfx-cw-tick'}
          />
        ))}
        <g className="pfx-cw-hand-wrap">
          <line x1="32" y1="32" x2="32" y2="12" className="pfx-cw-hand" />
        </g>
        <circle cx="32" cy="32" r="2.8" className="pfx-cw-pivot" />
      </svg>
      {!corners && <span className="pfx-cw-num">{value}</span>}
    </span>
  );
}
