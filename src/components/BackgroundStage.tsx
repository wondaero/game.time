interface Props {
  boardId: string;
}

const MOTES = Array.from({ length: 14 }, (_, i) => ({
  left: `${(i * 7.3 + 5) % 94}%`,
  top: `${(i * 13.7 + 8) % 88}%`,
  size: 3.5 + (i % 4) * 1.4,
  delay: `${(i * 0.7) % 6}s`,
  dur: `${7 + (i % 5) * 2.2}s`,
}));

/**
 * 풀세트 일러스트 보드 테마 전용 배경 스테이지.
 * - board.labyrinth-full: 시계 미궁 (대표 테마)
 * - board.tower-full: 황혼의 시계탑 (전설 특별 테마)
 */
export function BackgroundStage({ boardId }: Props) {
  if (boardId !== 'board.labyrinth-full' && boardId !== 'board.tower-full') {
    return null;
  }

  const isTower = boardId === 'board.tower-full';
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
