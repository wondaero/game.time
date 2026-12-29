interface Props {
  boardId: string;
}

/** 톱니바퀴 SVG 경로 생성 (중심 0,0) */
function gearPath(teeth: number, outerR: number, innerR: number): string {
  const step = (Math.PI * 2) / teeth;
  const pts: string[] = [];
  for (let i = 0; i < teeth; i++) {
    const a0 = i * step;
    const a1 = a0 + step * 0.22;
    const a2 = a0 + step * 0.48;
    const a3 = a0 + step * 0.7;
    pts.push(
      `${(Math.cos(a0) * innerR).toFixed(1)},${(Math.sin(a0) * innerR).toFixed(1)}`,
      `${(Math.cos(a1) * outerR).toFixed(1)},${(Math.sin(a1) * outerR).toFixed(1)}`,
      `${(Math.cos(a2) * outerR).toFixed(1)},${(Math.sin(a2) * outerR).toFixed(1)}`,
      `${(Math.cos(a3) * innerR).toFixed(1)},${(Math.sin(a3) * innerR).toFixed(1)}`,
    );
  }
  return `M${pts.join(' L')} Z`;
}

const GEAR_BIG = gearPath(24, 170, 152);
const GEAR_MID = gearPath(18, 118, 104);
const GEAR_SMALL = gearPath(14, 72, 61);

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 7.3 + 5) % 94}%`,
  top: `${(i * 13.7 + 8) % 88}%`,
  size: 2.5 + (i % 4) * 1.4,
  delay: `${(i * 0.7) % 6}s`,
  dur: `${7 + (i % 5) * 2.2}s`,
}));

/**
 * 살아 움직이는 게임 배경 스테이지.
 * - board.chronolabyrinth (A안): 회전하는 거대 황동 톱니바퀴 · 천문 궤도 링 · 부유 금빛 입자
 * - board.chronotower (B안): 황혼빛 애니풍 시계탑 실루엣 · 초승달 · 흘러가는 구름 · 마법진 룬
 */
export function BackgroundStage({ boardId }: Props) {
  if (
    boardId === 'board.labyrinth-art' ||
    boardId === 'board.tower-art' ||
    boardId === 'board.labyrinth-full' ||
    boardId === 'board.tower-full'
  ) {
    const isTower = boardId === 'board.tower-art' || boardId === 'board.tower-full';
    return (
      <div className={`bg-stage bg-stage-art ${isTower ? 'art-tower' : 'art-labyrinth'}`} aria-hidden="true">
        <div
          className="bg-art-img"
          style={{
            backgroundImage: `url(${isTower ? '/themes/tower-bg.jpg' : '/themes/labyrinth-bg.jpg'})`,
          }}
        />
        <div className="bg-art-vignette" />
        <div className="bg-motes">
          {MOTES.map((m, i) => (
            <i
              key={i}
              className={`bg-mote ${isTower ? 'tower' : ''}`}
              style={{
                left: m.left,
                top: m.top,
                width: m.size + 1,
                height: m.size + 1,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (boardId === 'board.chronolabyrinth') {
    return (
      <div className="bg-stage stage-labyrinth" aria-hidden="true">
        <svg className="bg-stage-svg" viewBox="0 0 450 800" preserveAspectRatio="xMidYMid slice">
          <defs>
            <radialGradient id="lab-glow" cx="50%" cy="46%" r="60%">
              <stop offset="0%" stopColor="#1e2d48" stopOpacity="0.65" />
              <stop offset="55%" stopColor="#0d1524" stopOpacity="0.3" />
              <stop offset="100%" stopColor="#070b12" stopOpacity="0" />
            </radialGradient>
            <linearGradient id="lab-brass" x1="0%" y1="0%" x2="100%" y2="100%">
              <stop offset="0%" stopColor="#e8c87a" stopOpacity="0.34" />
              <stop offset="100%" stopColor="#8a6428" stopOpacity="0.14" />
            </linearGradient>
          </defs>

          <rect width="450" height="800" fill="url(#lab-glow)" />

          {/* 우상단 거대 톱니바퀴 (시계방향 저속 회전) */}
          <g transform="translate(390 110)">
            <g className="bg-spin-cw-slow">
              <path d={GEAR_BIG} fill="none" stroke="url(#lab-brass)" strokeWidth="2.4" />
              <circle r="126" fill="none" stroke="url(#lab-brass)" strokeWidth="1.4" strokeDasharray="8 6" />
              <circle r="64" fill="none" stroke="url(#lab-brass)" strokeWidth="1.6" />
              {[0, 60, 120, 180, 240, 300].map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1="-64"
                  x2="0"
                  y2="-126"
                  transform={`rotate(${deg})`}
                  stroke="url(#lab-brass)"
                  strokeWidth="2.2"
                />
              ))}
            </g>
          </g>

          {/* 좌하단 맞물린 톱니바퀴 (반시계방향 회전) */}
          <g transform="translate(55 660)">
            <g className="bg-spin-ccw-slow">
              <path d={GEAR_MID} fill="none" stroke="url(#lab-brass)" strokeWidth="2.2" />
              <circle r="84" fill="none" stroke="url(#lab-brass)" strokeWidth="1.2" />
              <circle r="34" fill="none" stroke="url(#lab-brass)" strokeWidth="1.6" />
              {[0, 72, 144, 216, 288].map((deg) => (
                <line
                  key={deg}
                  x1="0"
                  y1="-34"
                  x2="0"
                  y2="-84"
                  transform={`rotate(${deg})`}
                  stroke="url(#lab-brass)"
                  strokeWidth="2"
                />
              ))}
            </g>
          </g>

          {/* 좌상단 보조 기어 */}
          <g transform="translate(48 220)">
            <g className="bg-spin-ccw-med">
              <path d={GEAR_SMALL} fill="none" stroke="url(#lab-brass)" strokeWidth="1.8" />
              <circle r="44" fill="none" stroke="url(#lab-brass)" strokeWidth="1.1" />
            </g>
          </g>

          {/* 중앙 천문 궤도 링 */}
          <g transform="translate(225 400)">
            <g className="bg-spin-cw-ultra">
              <circle r="215" fill="none" stroke="#d4af6a" strokeOpacity="0.16" strokeWidth="1.2" />
              <circle r="196" fill="none" stroke="#d4af6a" strokeOpacity="0.12" strokeWidth="1" strokeDasharray="3 9" />
              {Array.from({ length: 12 }, (_, i) => (
                <line
                  key={i}
                  x1="0"
                  y1="-206"
                  x2="0"
                  y2="-218"
                  transform={`rotate(${i * 30})`}
                  stroke="#e8c87a"
                  strokeOpacity="0.32"
                  strokeWidth={i % 3 === 0 ? 2.2 : 1.2}
                />
              ))}
            </g>
          </g>
        </svg>

        {/* 부유하는 금빛 별가루 입자 */}
        <div className="bg-motes">
          {MOTES.map((m, i) => (
            <i
              key={i}
              className="bg-mote"
              style={{
                left: m.left,
                top: m.top,
                width: m.size,
                height: m.size,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  if (boardId === 'board.chronotower') {
    return (
      <div className="bg-stage stage-tower" aria-hidden="true">
        <svg className="bg-stage-svg" viewBox="0 0 450 800" preserveAspectRatio="xMidYMid slice">
          <defs>
            <linearGradient id="tw-sky" x1="0%" y1="0%" x2="0%" y2="100%">
              <stop offset="0%" stopColor="#1f163b" />
              <stop offset="38%" stopColor="#46285e" />
              <stop offset="72%" stopColor="#86436a" />
              <stop offset="100%" stopColor="#261830" />
            </linearGradient>
            <radialGradient id="tw-moon-glow" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#fff4c4" stopOpacity="0.55" />
              <stop offset="50%" stopColor="#f5c678" stopOpacity="0.18" />
              <stop offset="100%" stopColor="#f5c678" stopOpacity="0" />
            </radialGradient>
            <radialGradient id="tw-lantern" cx="50%" cy="50%" r="50%">
              <stop offset="0%" stopColor="#ffd98a" stopOpacity="0.6" />
              <stop offset="100%" stopColor="#ffd98a" stopOpacity="0" />
            </radialGradient>
          </defs>

          {/* 황혼빛 애니풍 하늘 */}
          <rect width="450" height="800" fill="url(#tw-sky)" />

          {/* 초승달 & 달빛 후광 */}
          <circle cx="352" cy="148" r="76" fill="url(#tw-moon-glow)" />
          <path
            d="M358,118 A28,28 0 1,0 374,166 A22,22 0 1,1 358,118 Z"
            fill="#fff5cf"
            opacity="0.92"
          />

          {/* 흘러가는 황혼 구름 */}
          <g className="bg-cloud-drift" opacity="0.28">
            <ellipse cx="120" cy="215" rx="95" ry="22" fill="#f7a8b8" />
            <ellipse cx="165" cy="205" rx="68" ry="18" fill="#ffd2b8" />
            <ellipse cx="340" cy="260" rx="105" ry="24" fill="#d989b5" />
          </g>

          {/* 좌측 시계탑 실루엣 */}
          <g opacity="0.58">
            <polygon points="78,78 44,162 112,162" fill="#231638" />
            <rect x="48" y="162" width="60" height="290" fill="#27193f" />
            <rect x="38" y="156" width="80" height="10" rx="2" fill="#372257" />
            {/* 시계탑 발광 문자판 */}
            <circle cx="78" cy="214" r="22" fill="#fff0c9" stroke="#d8a25e" strokeWidth="3" />
            <line x1="78" y1="214" x2="78" y2="201" stroke="#362247" strokeWidth="2.4" strokeLinecap="round" />
            <line x1="78" y1="214" x2="88" y2="218" stroke="#362247" strokeWidth="1.8" strokeLinecap="round" />
            {/* 탑 창문 불빛 */}
            <rect x="69" y="266" width="18" height="30" rx="9" fill="#ffd98a" opacity="0.72" />
            <rect x="69" y="324" width="18" height="30" rx="9" fill="#ffd98a" opacity="0.48" />
          </g>

          {/* 우측 원경 성곽 실루엣 */}
          <g opacity="0.45" fill="#241538">
            <polygon points="392,330 374,380 410,380" />
            <rect x="376" y="380" width="32" height="140" />
            <polygon points="424,352 410,392 438,392" />
            <rect x="412" y="392" width="26" height="128" />
          </g>

          {/* 보드 뒤 회전하는 마법진 시계 룬 */}
          <g transform="translate(225 405)">
            <g className="bg-spin-cw-slow">
              <circle r="185" fill="none" stroke="#ffd98a" strokeOpacity="0.22" strokeWidth="1.8" strokeDasharray="10 8" />
              <circle r="168" fill="none" stroke="#b9e6ff" strokeOpacity="0.18" strokeWidth="1.2" />
              {[0, 45, 90, 135, 180, 225, 270, 315].map((deg) => (
                <polygon
                  key={deg}
                  points="0,-174 4,-184 -4,-184"
                  transform={`rotate(${deg})`}
                  fill="#ffe39a"
                  opacity="0.34"
                />
              ))}
            </g>
          </g>

          {/* 따뜻한 가로등 빛 */}
          <circle cx="34" cy="242" r="46" fill="url(#tw-lantern)" />
          <circle cx="422" cy="378" r="40" fill="url(#tw-lantern)" />
        </svg>

        {/* 반짝이는 애니풍 빛입자 */}
        <div className="bg-motes">
          {MOTES.map((m, i) => (
            <i
              key={i}
              className="bg-mote tower"
              style={{
                left: m.left,
                top: m.top,
                width: m.size + 1,
                height: m.size + 1,
                animationDelay: m.delay,
                animationDuration: m.dur,
              }}
            />
          ))}
        </div>
      </div>
    );
  }

  return null;
}
