import { useEffect } from 'react';
import { IconX } from './Icons';

interface Props {
  onClose: () => void;
}

const HOURS = [12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11];

export function RulesModal({ onClose }: Props) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onClose]);

  return (
    <div className="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="rules-title" onClick={onClose}>
      <div className="modal-sheet rules-sheet" onClick={(e) => e.stopPropagation()}>
        <header className="modal-head">
          <div>
            <p className="modal-kicker">HOW TO PLAY</p>
            <h2 id="rules-title">게임 규칙</h2>
          </div>
          <button type="button" className="icon-btn" onClick={onClose} aria-label="규칙 닫기">
            <IconX />
          </button>
        </header>

        <div className="modal-body">
          {/* 1. 시계 덧셈 */}
          <section className="rule-block">
            <h3>1. 12시간 시계 덧셈</h3>
            <p>
              내 카드 1장을 골라 보드 칸에 놓으면, 기존 숫자에 카드 숫자가 <strong>시계처럼</strong> 더해집니다. 빈 칸에 놓으면 카드 숫자가 그대로 적힙니다.
            </p>
            <div className="clock-demo" aria-label="예시: 9에 5를 더하면 2가 됩니다">
              <svg viewBox="0 0 140 140" className="clock-svg">
                <circle cx="70" cy="70" r="58" className="clock-ring" />
                {/* 9시(180deg) -> 2시(-30deg) 시계방향 호 */}
                <path
                  d="M 24 70 A 46 46 0 0 1 110 47"
                  className="clock-arc"
                  fill="none"
                />
                {HOURS.map((h, idx) => {
                  const angle = ((idx * 30 - 90) * Math.PI) / 180;
                  const x = 70 + Math.cos(angle) * 46;
                  const y = 70 + Math.sin(angle) * 46;
                  const active = h === 9 || h === 2;
                  return (
                    <g key={h}>
                      {active && (
                        <circle
                          cx={x}
                          cy={y}
                          r="11"
                          className={h === 9 ? 'clock-dot start' : 'clock-dot end'}
                        />
                      )}
                      <text
                        x={x}
                        y={y + 4}
                        textAnchor="middle"
                        className={active ? 'clock-num active' : 'clock-num'}
                      >
                        {h}
                      </text>
                    </g>
                  );
                })}
              </svg>
              <div className="clock-eq">
                <span className="eq-pill">9</span>
                <span className="eq-op">+</span>
                <span className="eq-pill accent">5</span>
                <span className="eq-op">=</span>
                <span className="eq-pill result">2</span>
                <small>12를 넘어가면 다시 1부터 이어집니다</small>
              </div>
            </div>
          </section>

          {/* 2. 승리 조건 */}
          <section className="rule-block">
            <h3>2. 가로 · 세로 · 대각선 3칸 완성</h3>
            <p>내 수로 아래 패턴 중 하나가 만들어지면 즉시 승리합니다.</p>
            <div className="pattern-grid">
              <div className="pattern-card ok">
                <div className="mini-tiles">
                  <span>7</span>
                  <span>7</span>
                  <span>7</span>
                </div>
                <small>같은 숫자 3칸</small>
              </div>
              <div className="pattern-card ok">
                <div className="mini-tiles">
                  <span>3</span>
                  <span>4</span>
                  <span>5</span>
                </div>
                <small>오름차순 연속</small>
              </div>
              <div className="pattern-card ok">
                <div className="mini-tiles">
                  <span>8</span>
                  <span>7</span>
                  <span>6</span>
                </div>
                <small>내림차순 연속</small>
              </div>
              <div className="pattern-card no">
                <div className="mini-tiles">
                  <span>11</span>
                  <span>12</span>
                  <span>1</span>
                </div>
                <small>12 → 1은 불가</small>
              </div>
            </div>
          </section>

          {/* 3. 턴 & 시간 뒤틀림 */}
          <section className="rule-block">
            <h3>3. 공개 손패 &amp; 시간 뒤틀림</h3>
            <ul className="rule-list">
              <li>양쪽의 카드 3장은 <strong>서로 공개</strong>됩니다. 상대의 다음 수를 읽고 막으세요.</li>
              <li>제한 시간이 끝나면 선택한 카드(없으면 무작위)가 임의 칸에 자동 배치됩니다.</li>
              <li>한두 칸에만 계속 쌓아 판이 정체되면 <strong>시간이 뒤틀려</strong> 빈 칸에 무작위 숫자가 생성됩니다.</li>
              <li>120수 안에 승부가 나지 않으면 무승부로 종료됩니다.</li>
            </ul>
          </section>
        </div>

        <footer className="modal-foot">
          <button type="button" className="btn-primary full" onClick={onClose}>
            확인했습니다
          </button>
        </footer>
      </div>
    </div>
  );
}
