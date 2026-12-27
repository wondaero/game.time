import type { CSSProperties } from 'react';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

interface ParticleVector {
  angle: number;
  dist: number;
  delay: number;
  scale: number;
  alt?: boolean;
}

/** 결정론적 방사형 스파크 16개 (매번 부드럽고 균형 잡힌 폭발 궤적) */
const SPARKS: readonly ParticleVector[] = Array.from({ length: 16 }, (_, i) => {
  const baseAngle = i * (360 / 16);
  const jitter = ((i * 37) % 15) - 7;
  const dist = 48 + ((i * 23) % 34); // % of tile size
  const delay = (i % 4) * 18;
  const scale = 0.72 + ((i * 19) % 5) * 0.12;
  return { angle: baseAngle + jitter, dist, delay, scale, alt: i % 3 === 0 };
});

/** 결정론적 별가루 14개 (회전·부유감 있는 4각 별 입자) */
const STARS: readonly ParticleVector[] = Array.from({ length: 14 }, (_, i) => {
  const baseAngle = i * (360 / 14) + 12;
  const dist = 44 + ((i * 29) % 38);
  const delay = (i % 5) * 24;
  const scale = 0.65 + ((i * 13) % 5) * 0.14;
  return { angle: baseAngle, dist, delay, scale, alt: i % 2 === 0 };
});

/**
 * 불꽃 스파크 이펙트 (place.spark)
 * 타일 중심에서 날카로운 금빛·플레이어색 불꽃 파편 16개가 방사형으로 튕겨 나간다.
 */
export function SparkBurstEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-spark', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-spark-core" />
      <span className="pfx-particles">
        {SPARKS.map((p, idx) => (
          <i
            key={idx}
            className={cls('pfx-spark-bit', p.alt && 'alt')}
            style={
              {
                '--pa': `${p.angle}deg`,
                '--pd': `${p.dist}px`,
                '--pdelay': `${p.delay}ms`,
                '--ps': p.scale,
              } as CSSProperties
            }
          />
        ))}
      </span>
      {!corners && <span className="pfx-pop-num">{value}</span>}
    </span>
  );
}

/**
 * 별가루 산개 이펙트 (place.stardust)
 * 반짝이는 마름모/별빛 입자 14개가 회전하며 부드럽게 사방으로 흩어진다.
 */
export function StardustEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-stardust', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-stardust-halo" />
      <span className="pfx-particles">
        {STARS.map((p, idx) => (
          <svg
            key={idx}
            viewBox="0 0 12 12"
            className={cls('pfx-star-bit', p.alt && 'alt')}
            style={
              {
                '--pa': `${p.angle}deg`,
                '--pd': `${p.dist}px`,
                '--pdelay': `${p.delay}ms`,
                '--ps': p.scale,
              } as CSSProperties
            }
          >
            <path d="M6 0.5 L7.4 4.6 L11.5 6 L7.4 7.4 L6 11.5 L4.6 7.4 L0.5 6 L4.6 4.6 Z" />
          </svg>
        ))}
      </span>
      {!corners && <span className="pfx-pop-num">{value}</span>}
    </span>
  );
}
