import type { CardOrnamentProps, Skin } from '../types';

/** 황동 회중시계 카드 장식: 모서리 미세 리벳 + 중앙 나침반 링 */
function BrassOrnament({ selected }: CardOrnamentProps) {
  return (
    <svg className="card-ornament" viewBox="0 0 66 76" aria-hidden>
      <rect
        x="4"
        y="4"
        width="58"
        height="68"
        rx="8"
        fill="none"
        stroke="currentColor"
        strokeOpacity={selected ? 0.38 : 0.28}
        strokeWidth="1"
      />
      <circle
        cx="33"
        cy="38"
        r="19"
        fill="none"
        stroke="currentColor"
        strokeOpacity={selected ? 0.22 : 0.16}
        strokeWidth="0.9"
        strokeDasharray="2 3"
      />
      <circle cx="9" cy="9" r="1.2" fill="currentColor" fillOpacity="0.45" />
      <circle cx="57" cy="9" r="1.2" fill="currentColor" fillOpacity="0.45" />
      <circle cx="9" cy="67" r="1.2" fill="currentColor" fillOpacity="0.45" />
      <circle cx="57" cy="67" r="1.2" fill="currentColor" fillOpacity="0.45" />
    </svg>
  );
}

/** 기어 크로노 카드 장식: 12눈금 미세 탈진기 다이얼 */
function ClockworkOrnament({ selected }: CardOrnamentProps) {
  return (
    <svg className="card-ornament" viewBox="0 0 66 76" aria-hidden>
      <circle
        cx="33"
        cy="38"
        r="22"
        fill="none"
        stroke="currentColor"
        strokeOpacity={selected ? 0.28 : 0.18}
        strokeWidth="1"
      />
      {Array.from({ length: 12 }, (_, i) => (
        <line
          key={i}
          x1="33"
          y1="17"
          x2="33"
          y2={i % 3 === 0 ? '21' : '19.5'}
          transform={`rotate(${i * 30} 33 38)`}
          stroke="currentColor"
          strokeOpacity={selected ? 0.42 : 0.3}
          strokeWidth={i % 3 === 0 ? '1.3' : '0.9'}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/** 상아 포슬린 카드 장식: 얇은 청동 이중 선 */
function IvoryOrnament({ selected }: CardOrnamentProps) {
  return (
    <svg className="card-ornament" viewBox="0 0 66 76" aria-hidden>
      <rect
        x="4.5"
        y="4.5"
        width="57"
        height="67"
        rx="7.5"
        fill="none"
        stroke="currentColor"
        strokeOpacity={selected ? 0.32 : 0.25}
        strokeWidth="1"
      />
      <path
        d="M25 10 H41 M25 66 H41"
        stroke="currentColor"
        strokeOpacity={selected ? 0.45 : 0.34}
        strokeWidth="1.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

/**
 * 새 카드 스킨 추가 방법:
 * 이 배열에 Skin 객체 1개 추가 (+ 필요 시 styles.css에 className 스타일 정의).
 */
export const CARD_SKINS: Skin[] = [
  {
    id: 'card.classic',
    slot: 'card',
    name: '슬레이트 클래식',
    desc: '현재 보드 테마에 어우러지는 절제된 기본 카드',
    rarity: 'common',
    className: 'card-skin-classic',
    swatch: ['#1e2531', '#12161d', '#d4af6a'],
  },
  {
    id: 'card.brass',
    slot: 'card',
    name: '황동 회중시계',
    desc: '이중 황동 테두리와 코너 리벳이 각인된 장인 카드',
    rarity: 'rare',
    unlockHint: '초보 AI 1승 달성',
    className: 'card-skin-brass',
    swatch: ['#3a2d18', '#1f180c', '#e6c278'],
    Ornament: BrassOrnament,
  },
  {
    id: 'card.ivory',
    slot: 'card',
    name: '상아 포슬린',
    desc: '따뜻한 상아 도자기 질감과 청동 세선 각인',
    rarity: 'epic',
    unlockHint: '중급 AI 1승 달성',
    className: 'card-skin-ivory',
    swatch: ['#faf5ea', '#ebe2d0', '#8f6528'],
    Ornament: IvoryOrnament,
  },
  {
    id: 'card.clockwork',
    slot: 'card',
    name: '기어 크로노',
    desc: '12시간 눈금 다이얼이 새겨진 다크 스틸 크로노그래프',
    rarity: 'legendary',
    unlockHint: '고수 AI 1승 달성',
    className: 'card-skin-clockwork',
    swatch: ['#151d28', '#0a0f16', '#5ad0e0'],
    Ornament: ClockworkOrnament,
  },
];
