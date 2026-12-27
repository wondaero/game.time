import { useEffect, useRef } from 'react';
import { playTick } from '../audio/sound';
import { TURN_MS } from '../game/engine';

interface Props {
  startedAt: number;
  running: boolean;
  duration?: number;
}

/** rAF 로 DOM 을 직접 갱신 (매 프레임 리렌더 방지) + 마지막 10초 초침 사운드 */
export function TimerBar({ startedAt, running, duration = TURN_MS }: Props) {
  const fill = useRef<HTMLDivElement>(null);
  const label = useRef<HTMLSpanElement>(null);
  const lastSecRef = useRef<number | null>(null);

  useEffect(() => {
    const el = fill.current;
    const lb = label.current;
    if (!el || !lb) return;
    lastSecRef.current = null;

    if (!running) {
      el.style.transform = 'scaleX(0)';
      el.classList.remove('danger');
      lb.classList.remove('danger');
      lb.textContent = '';
      return;
    }

    if (duration <= 0) {
      el.style.transform = 'scaleX(1)';
      el.classList.remove('danger');
      lb.classList.remove('danger');
      lb.textContent = '∞';
      return;
    }

    let raf = 0;
    const tick = () => {
      const left = Math.max(0, duration - (performance.now() - startedAt));
      const sec = Math.ceil(left / 1000);
      const urgent = left <= 10_000 && left > 0;

      el.style.transform = `scaleX(${left / duration})`;
      el.classList.toggle('danger', urgent);
      lb.classList.toggle('danger', urgent);
      lb.textContent = `${sec}`;

      if (urgent && lastSecRef.current !== sec) {
        if (lastSecRef.current !== null || sec <= 10) {
          playTick(sec <= 5);
        }
        lastSecRef.current = sec;
      }

      if (left > 0) raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [startedAt, running, duration]);

  return (
    <div className="timer" aria-hidden={!running}>
      <div className="timer-track">
        <div ref={fill} className="timer-fill" />
      </div>
      <span ref={label} className="timer-label" />
    </div>
  );
}
