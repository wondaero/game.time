import { useEffect, useId, useState } from 'react';
import { TIERS, type TierGrade } from '../game/economy';

interface Props {
  /** null이면 언랭크(디지털 시계) */
  tierIdx: number | null;
  rp: number;
  size?: number;
  variant?: 'badge' | 'hero';
  /** true이면 티어 점수가 아니라 실제 현재 시각으로 시침·분침·초침(또는 디지털 시계)이 실시간 움직임 */
  liveTime?: boolean;
}

function useNow(enabled: boolean): Date {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    if (!enabled) return;
    setNow(new Date());
    const id = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(id);
  }, [enabled]);
  return now;
}

const PALETTE: Record<
  TierGrade,
  {
    rimA: string;
    rimB: string;
    rimC: string;
    faceA: string;
    faceB: string;
    accent: string;
    gem: string;
    hand: string;
    glow: string;
  }
> = {
  bronze: {
    rimA: '#d49461',
    rimB: '#9a5f32',
    rimC: '#5c3416',
    faceA: '#221812',
    faceB: '#140e0a',
    accent: '#dfa270',
    gem: '#e08952',
    hand: '#f5dec9',
    glow: 'rgba(184, 123, 75, 0.25)',
  },
  silver: {
    rimA: '#eef3fa',
    rimB: '#a9b6c7',
    rimC: '#5d6b7d',
    faceA: '#19202b',
    faceB: '#0f141c',
    accent: '#d5e0ee',
    gem: '#8ec5ff',
    hand: '#f7faff',
    glow: 'rgba(180, 200, 228, 0.28)',
  },
  gold: {
    rimA: '#ffe594',
    rimB: '#d8a63c',
    rimC: '#7d5712',
    faceA: '#241c0f',
    faceB: '#120e07',
    accent: '#f7d472',
    gem: '#e04848',
    hand: '#fff6da',
    glow: 'rgba(245, 210, 102, 0.34)',
  },
  diamond: {
    rimA: '#c4f4ff',
    rimB: '#58b4e8',
    rimC: '#244e8a',
    faceA: '#101d36',
    faceB: '#080e1c',
    accent: '#ffe38a',
    gem: '#8ef0ff',
    hand: '#eefbff',
    glow: 'rgba(110, 220, 255, 0.42)',
  },
};

/**
 * 언랭크(티어 없음) 전용 기본 디지털 시계.
 * liveTime=true일 때 실제 현재 시각(HH:MM)과 초(SS)를 실시간으로 표시한다.
 */
function UnrankedDigitalClock({
  size,
  variant,
  liveTime,
  now,
}: {
  size: number;
  variant: 'badge' | 'hero';
  liveTime: boolean;
  now: Date;
}) {
  const uid = useId().replace(/:/g, '');
  const isHero = variant === 'hero';
  const hh = String(now.getHours()).padStart(2, '0');
  const mm = String(now.getMinutes()).padStart(2, '0');
  const ss = String(now.getSeconds()).padStart(2, '0');
  const sep = now.getSeconds() % 2 === 0 ? ':' : ' ';
  const readout = liveTime ? `${hh}${sep}${mm}` : '--:--';

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`tier-clock-svg grade-unranked variant-${variant}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={`unr-rim-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#6c7587" />
          <stop offset="50%" stopColor="#434a57" />
          <stop offset="100%" stopColor="#262b34" />
        </linearGradient>
        <linearGradient id={`unr-lcd-${uid}`} x1="0%" y1="0%" x2="0%" y2="100%">
          <stop offset="0%" stopColor="#141a21" />
          <stop offset="100%" stopColor="#0b0f14" />
        </linearGradient>
      </defs>

      {/* 외곽 팔각/라운드 디지털 케이스 */}
      <rect
        x="10"
        y="22"
        width="100"
        height="76"
        rx="18"
        fill={`url(#unr-lcd-${uid})`}
        stroke={`url(#unr-rim-${uid})`}
        strokeWidth={isHero ? 5 : 7}
      />
      {/* 상단 버튼 러그 */}
      <rect x="34" y="16" width="18" height="6" rx="2.5" fill="#4f5766" />
      <rect x="68" y="16" width="18" height="6" rx="2.5" fill="#4f5766" />

      {/* 내부 LCD 프레임 */}
      <rect
        x="19"
        y="32"
        width="82"
        height="56"
        rx="10"
        fill="#0d1419"
        stroke="#2f3b47"
        strokeWidth="2"
      />

      {/* 디지털 시간 표시 */}
      <text
        x="60"
        y="66"
        textAnchor="middle"
        fill="#89c4d4"
        fontSize={isHero ? '25' : '30'}
        fontWeight="700"
        fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
        letterSpacing="1.5"
      >
        {readout}
      </text>

      {isHero && (
        <text
          x="60"
          y="81"
          textAnchor="middle"
          fill="#5c7685"
          fontSize="8.5"
          fontWeight="600"
          letterSpacing="1.8"
        >
          {liveTime ? `UNRANKED · ${ss}s` : 'UNRANKED'}
        </text>
      )}
    </svg>
  );
}

/**
 * 4대 재질(동·은·금·다이아) × 3단계(1·2·3단) 실시간 시계 티어 엠블럼.
 * - liveTime=true(타이틀 화면): 실제 현재 시각으로 시침·분침·초침이 실시간 움직인다.
 * - liveTime=false(티어 배지): 내 티어(1~12시)와 점수(분, 12시는 초)에 맞춰 회전한다.
 */
export function TierClockBadge({ tierIdx, rp, size = 20, variant = 'badge', liveTime = false }: Props) {
  const uid = useId().replace(/:/g, '');
  const now = useNow(liveTime);

  if (tierIdx === null || tierIdx === undefined) {
    return <UnrankedDigitalClock size={size} variant={variant} liveTime={liveTime} now={now} />;
  }

  const tier = TIERS[Math.min(TIERS.length - 1, Math.max(0, tierIdx))] ?? TIERS[0];
  const pal = PALETTE[tier.grade];
  const isHero = variant === 'hero';
  const rimGrad = `tier-rim-${uid}`;
  const faceGrad = `tier-face-${uid}`;
  const glowGrad = `tier-glow-${uid}`;

  const hours = liveTime ? now.getHours() % 12 : tier.hour % 12;
  const mins = liveTime ? now.getMinutes() : tier.zeroSum ? Math.floor(rp / 60) % 60 : rp % 60;
  const secs = liveTime ? now.getSeconds() : tier.zeroSum ? rp % 60 : 0;
  const showSecondHand = liveTime || tier.zeroSum;

  const hourDeg = hours * 30 + mins * 0.5;
  const minDeg = mins * 6 + (liveTime ? secs * 0.1 : 0);
  const secDeg = secs * 6;

  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 120 120"
      className={`tier-clock-svg grade-${tier.grade} step-${tier.step} variant-${variant}`}
      aria-hidden
    >
      <defs>
        <linearGradient id={rimGrad} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor={pal.rimA} />
          <stop offset="52%" stopColor={pal.rimB} />
          <stop offset="100%" stopColor={pal.rimC} />
        </linearGradient>
        <radialGradient id={faceGrad} cx="42%" cy="34%" r="68%">
          <stop offset="0%" stopColor={pal.faceA} />
          <stop offset="100%" stopColor={pal.faceB} />
        </radialGradient>
        <radialGradient id={glowGrad} cx="50%" cy="50%" r="50%">
          <stop offset="0%" stopColor={pal.glow} />
          <stop offset="100%" stopColor="rgba(0,0,0,0)" />
        </radialGradient>
      </defs>

      {/* 히어로 또는 3단계 이상 은은한 후광 */}
      {(isHero || tier.step === 3) && <circle cx="60" cy="60" r="58" fill={`url(#${glowGrad})`} />}

      {/* 3단계(3·6·9·12시): 좌우 크레스트/날개 아크 + 4방향 보석 */}
      {tier.step === 3 && (
        <g>
          <path
            d="M17,44 C6,52 6,68 17,76 C12,67 12,53 17,44 Z"
            fill={`url(#${rimGrad})`}
            opacity="0.92"
          />
          <path
            d="M103,44 C114,52 114,68 103,76 C108,67 108,53 103,44 Z"
            fill={`url(#${rimGrad})`}
            opacity="0.92"
          />
          <polygon points="60,4 66,14 54,14" fill={`url(#${rimGrad})`} />
          <polygon points="60,116 66,106 54,106" fill={`url(#${rimGrad})`} />
          <polygon points="4,60 14,66 14,54" fill={`url(#${rimGrad})`} />
          <polygon points="116,60 106,66 106,54" fill={`url(#${rimGrad})`} />
        </g>
      )}

      {/* 2단계 이상(2·3, 5·6, 8·9, 11·12시): 상단 용두(크라운) + 좌우 러그 */}
      {tier.step >= 2 && (
        <g>
          <rect x="53" y="8" width="14" height="8" rx="3" fill={`url(#${rimGrad})`} />
          <rect x="56.5" y="14" width="7" height="5" fill={pal.rimC} />
          <circle cx="15" cy="60" r="3.4" fill={pal.gem} stroke={pal.rimA} strokeWidth="1.2" />
          <circle cx="105" cy="60" r="3.4" fill={pal.gem} stroke={pal.rimA} strokeWidth="1.2" />
        </g>
      )}

      {/* 12시 전용 상단 황금 왕관 */}
      {tier.zeroSum && (
        <polygon
          points="43,19 48,6 56,14 60,4 64,14 72,6 77,19"
          fill={pal.accent}
          stroke={pal.rimC}
          strokeWidth="1.2"
          strokeLinejoin="round"
        />
      )}

      {/* 시계 외곽 베젤 & 문자판 */}
      <circle
        cx="60"
        cy="60"
        r="43"
        fill={`url(#${faceGrad})`}
        stroke={`url(#${rimGrad})`}
        strokeWidth={tier.step === 1 ? 6.5 : tier.step === 2 ? 7.5 : 8.5}
      />

      {/* 2단계 이상: 내부 이중 링 */}
      {tier.step >= 2 && (
        <circle
          cx="60"
          cy="60"
          r="35.5"
          fill="none"
          stroke={pal.accent}
          strokeOpacity="0.32"
          strokeWidth="1.5"
        />
      )}

      {/* 3단계: 내부 천문 궤도 링 */}
      {tier.step === 3 && (
        <circle
          cx="60"
          cy="60"
          r="21"
          fill="none"
          stroke={pal.accent}
          strokeOpacity="0.28"
          strokeWidth="1.2"
          strokeDasharray="3 3"
        />
      )}

      {/* 12시간 눈금 (1단계는 4방향, 2~3단계는 12방향) */}
      {Array.from({ length: 12 }, (_, i) => {
        const major = i % 3 === 0;
        if (tier.step === 1 && !major) return null;
        return (
          <line
            key={i}
            x1="60"
            y1={major ? 22.5 : 25}
            x2="60"
            y2={major ? 29.5 : 28.5}
            transform={`rotate(${i * 30} 60 60)`}
            stroke={major ? pal.accent : pal.rimA}
            strokeOpacity={major ? 0.95 : 0.55}
            strokeWidth={major ? 3.2 : 1.8}
            strokeLinecap="round"
          />
        );
      })}

      {/* 시침 (실제 시간 + 분 보정) */}
      <line
        x1="60"
        y1="63"
        x2="60"
        y2="36"
        transform={`rotate(${hourDeg} 60 60)`}
        stroke={pal.hand}
        strokeWidth={isHero ? 5.2 : 6.4}
        strokeLinecap="round"
      />

      {/* 분침 (실제 분) */}
      <line
        x1="60"
        y1="64"
        x2="60"
        y2="27"
        transform={`rotate(${minDeg} 60 60)`}
        stroke={pal.accent}
        strokeWidth={isHero ? 3.4 : 4.4}
        strokeLinecap="round"
      />

      {/* 초침 (타이틀 실시간 시계 또는 12시 티어) */}
      {showSecondHand && (
        <line
          x1="60"
          y1="68"
          x2="60"
          y2="24"
          transform={`rotate(${secDeg} 60 60)`}
          stroke="#ff6b6b"
          strokeWidth="2.2"
          strokeLinecap="round"
        />
      )}

      {/* 중심 피벗 */}
      <circle cx="60" cy="60" r="4.8" fill={pal.accent} stroke={pal.faceB} strokeWidth="1.4" />
    </svg>
  );
}
