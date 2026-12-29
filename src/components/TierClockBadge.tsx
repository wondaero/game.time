import { TIERS, type TierGrade } from '../game/economy';

interface Props {
  tierIdx: number;
  rp: number;
  size?: number;
}

const PALETTE: Record<
  TierGrade,
  { rimA: string; rimB: string; face: string; accent: string; hand: string }
> = {
  bronze: {
    rimA: '#b87b4b',
    rimB: '#6e4222',
    face: '#1b1410',
    accent: '#d49a6a',
    hand: '#f0d6be',
  },
  silver: {
    rimA: '#dde4ee',
    rimB: '#7d8a9c',
    face: '#131820',
    accent: '#c5d2e3',
    hand: '#f5f8fc',
  },
  gold: {
    rimA: '#f5d77f',
    rimB: '#9e7424',
    face: '#1b160d',
    accent: '#f0c965',
    hand: '#fff5d6',
  },
  diamond: {
    rimA: '#9be7ff',
    rimB: '#3b82b8',
    face: '#0c1526',
    accent: '#f5d77f',
    hand: '#e8fbff',
  },
};

/**
 * 4대 재질(동·은·금·다이아) × 3단계(1·2·3단) 실시간 시계 티어 배지.
 * 실제 내 티어(1~12시)와 점수(분, 12시는 초까지)에 맞춰 시침·분침·초침이 정확히 회전한다.
 */
export function TierClockBadge({ tierIdx, rp, size = 20 }: Props) {
  const tier = TIERS[Math.min(TIERS.length - 1, Math.max(0, tierIdx))] ?? TIERS[0];
  const pal = PALETTE[tier.grade];
  const gradId = `tier-rim-${tier.id}`;

  const mins = tier.zeroSum ? Math.floor(rp / 60) % 60 : rp % 60;
  const secs = tier.zeroSum ? rp % 60 : 0;

  const hourDeg = (tier.hour % 12) * 30 + mins * 0.5;
  const minDeg = mins * 6;
  const secDeg = secs * 6;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 40 40"
      className={`tier-clock-svg grade-${tier.grade} step-${tier.step}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={pal.rimA} />
          <stop offset="100%" stopColor={pal.rimB} />
        </linearGradient>
      </defs>

      {/* 3단계(각 재질 최상위 3시·6시·9시·12시): 외곽 4방향 다이아/리벳 장식 */}
      {tier.step === 3 && (
        <g fill={`url(#${gradId})`}>
          <polygon points="20,0.6 22.3,4.2 17.7,4.2" />
          <polygon points="39.4,20 35.8,22.3 35.8,17.7" />
          <polygon points="20,39.4 22.3,35.8 17.7,35.8" />
          <polygon points="0.6,20 4.2,22.3 4.2,17.7" />
        </g>
      )}

      {/* 12시 전용 상단 황금 왕관 */}
      {tier.zeroSum && (
        <polygon points="14,5.5 16.5,1 20,4 23.5,1 26,5.5" fill={pal.accent} />
      )}

      {/* 시계 외곽 베젤 & 문자판 */}
      <circle cx="20" cy="20" r="15.5" fill={pal.face} stroke={`url(#${gradId})`} strokeWidth={tier.step === 1 ? 2.4 : 3} />

      {/* 2단계 이상: 내부 이중 링 + 12/3/6/9 눈금 */}
      {tier.step >= 2 && (
        <>
          <circle cx="20" cy="20" r="12.4" fill="none" stroke={pal.accent} strokeOpacity="0.35" strokeWidth="0.9" />
          {[0, 90, 180, 270].map((deg) => (
            <line
              key={deg}
              x1="20"
              y1="6.8"
              x2="20"
              y2="9.4"
              transform={`rotate(${deg} 20 20)`}
              stroke={pal.accent}
              strokeWidth="1.5"
              strokeLinecap="round"
            />
          ))}
        </>
      )}

      {/* 시침 (실제 시간 + 분 보정) */}
      <line
        x1="20"
        y1="20"
        x2="20"
        y2="11.5"
        transform={`rotate(${hourDeg} 20 20)`}
        stroke={pal.hand}
        strokeWidth="2.4"
        strokeLinecap="round"
      />

      {/* 분침 (실제 분) */}
      <line
        x1="20"
        y1="20"
        x2="20"
        y2="8.8"
        transform={`rotate(${minDeg} 20 20)`}
        stroke={pal.accent}
        strokeWidth="1.6"
        strokeLinecap="round"
      />

      {/* 12시 전용 초침 */}
      {tier.zeroSum && (
        <line
          x1="20"
          y1="22"
          x2="20"
          y2="8"
          transform={`rotate(${secDeg} 20 20)`}
          stroke="#ff6b6b"
          strokeWidth="1"
          strokeLinecap="round"
        />
      )}

      <circle cx="20" cy="20" r="2" fill={pal.accent} />
    </svg>
  );
}
