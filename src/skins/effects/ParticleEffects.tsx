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

interface BokehOrb {
  x0: number;
  y0: number;
  dx: number;
  dy: number;
  size: number;
  blur: number;
  delay: number;
  tone: 0 | 1 | 2;
}

/** 결정론적 보케 빛망울 14개 (근경/중경/원경 블러 레이어 분리) */
const BOKEH_ORBS: readonly BokehOrb[] = Array.from({ length: 14 }, (_, i) => {
  const angle = (i * (360 / 14) + ((i * 23) % 19) - 9) * (Math.PI / 180);
  const startR = 14 + (i % 3) * 10;
  const travel = 24 + ((i * 17) % 28);
  const x0 = Math.round(Math.cos(angle) * startR);
  const y0 = Math.round(Math.sin(angle) * startR);
  const dx = Math.round(Math.cos(angle) * (startR + travel));
  const dy = Math.round(Math.sin(angle) * (startR + travel) - 8); // 미세하게 위로 부유
  const size = 10 + ((i * 7) % 14); // 10~23px 빛망울
  const blur = i % 3 === 0 ? 0.6 : i % 3 === 1 ? 1.6 : 2.8;
  const delay = (i % 5) * 32;
  const tone = (i % 3) as 0 | 1 | 2;
  return { x0, y0, dx, dy, size, blur, delay, tone };
});

/**
 * 보케 빛망울 이펙트 (place.bokeh)
 * 카드를 놓은 타일 주변으로 아웃포커스 빛망울(Bokeh)들이 부드럽게 피어오르며 사라진다.
 */
export function BokehEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-bokeh', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-bokeh-wash" />
      <span className="pfx-particles">
        {BOKEH_ORBS.map((orb, idx) => (
          <i
            key={idx}
            className={cls('pfx-bokeh-orb', `tone-${orb.tone}`)}
            style={
              {
                '--bx0': `${orb.x0}px`,
                '--by0': `${orb.y0}px`,
                '--bx1': `${orb.dx}px`,
                '--by1': `${orb.dy}px`,
                '--bsize': `${orb.size}px`,
                '--bblur': `${orb.blur}px`,
                '--pdelay': `${orb.delay}ms`,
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
 * 핀조명 이펙트 (place.spotlight)
 * 상단에서 무대 핀조명 빔이 타일로 쏟아져 내리며 원형 스포트라이트 풀을 비춘 뒤 서서히 꺼진다.
 */
export function SpotlightEffect({ value, by, climax, corners }: PlaceEffectProps) {
  return (
    <span className={cls('pfx pfx-spotlight', `by-${by}`, climax && 'climax', corners && 'corners')} aria-hidden>
      <span className="pfx-spot-beam" />
      <span className="pfx-spot-pool" />
      <span className="pfx-spot-rim" />
      {!corners && <span className="pfx-pop-num">{value}</span>}
    </span>
  );
}
