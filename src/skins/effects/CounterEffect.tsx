import { useEffect, useMemo, useState } from 'react';
import { MAX_NUM } from '../../game/engine';
import type { PlaceEffectProps } from '../types';
import { cls } from '../../util';

type CounterMode = 'clock' | 'linear';

function buildSequence(prevValue: number | null, added: number, value: number, mode: CounterMode): {
  steps: number[];
  dir: 1 | -1;
} {
  if (prevValue === null) {
    // 빈 칸 착수: 1 -> ... -> value
    const steps: number[] = [];
    for (let n = 1; n <= value; n++) steps.push(n);
    return { steps, dir: 1 };
  }

  if (mode === 'clock') {
    // 항상 시계방향 +1씩 (9 + 5 => 9, 10, 11, 12, 1, 2)
    const steps: number[] = [prevValue];
    let cur = prevValue;
    for (let i = 0; i < added; i++) {
      cur = (cur % MAX_NUM) + 1;
      steps.push(cur);
    }
    return { steps, dir: 1 };
  }

  // linear: 커지면 오름차순, 작아지면 내림차순 (9 -> 2 => 9, 8, 7, 6, 5, 4, 3, 2)
  if (prevValue === value) {
    // +12로 제자리 복귀 시 한 바퀴 시계방향 표시
    const steps: number[] = [prevValue];
    let cur = prevValue;
    for (let i = 0; i < MAX_NUM; i++) {
      cur = (cur % MAX_NUM) + 1;
      steps.push(cur);
    }
    return { steps, dir: 1 };
  }
  const dir: 1 | -1 = value > prevValue ? 1 : -1;
  const steps: number[] = [prevValue];
  for (let n = prevValue + dir; dir > 0 ? n <= value : n >= value; n += dir) {
    steps.push(n);
  }
  return { steps, dir };
}

interface CounterProps extends PlaceEffectProps {
  mode: CounterMode;
}

/**
 * 기계식 오도미터 카운터 이펙트
 * - clock: 12시간 시계방향으로 +1씩 카운팅 (12 -> 1 통과 시 황금 플래시)
 * - linear: 이전 값에서 새 값까지 직선 오름/내림 카운팅
 */
function CounterEffect({ prevValue, added, value, by, climax, corners, mode }: CounterProps) {
  const { steps, dir } = useMemo(
    () => buildSequence(prevValue, added, value, mode),
    [prevValue, added, value, mode],
  );
  const [stepIdx, setStepIdx] = useState(0);

  useEffect(() => {
    if (corners || steps.length <= 1) {
      setStepIdx(steps.length - 1);
      return;
    }
    const reduced = window.matchMedia?.('(prefers-reduced-motion: reduce)').matches;
    if (reduced) {
      setStepIdx(steps.length - 1);
      return;
    }

    setStepIdx(0);
    const totalMs = climax ? 1280 : 560;
    const count = steps.length - 1;
    const timers: number[] = [];

    // 초반 빠르게 넘어가고 마지막 1~2칸에서 감속(ease-out)하며 딱 안착
    for (let i = 1; i <= count; i++) {
      const p = i / count;
      const eased = 1 - Math.pow(1 - p, 1.75);
      const delay = Math.round(eased * totalMs);
      timers.push(window.setTimeout(() => setStepIdx(i), delay));
    }

    return () => timers.forEach(clearTimeout);
  }, [steps, climax, corners]);

  if (corners) {
    return (
      <span className={cls('pfx pfx-pop corners', `by-${by}`, climax && 'climax')} aria-hidden>
        <span className="pfx-pop-ring" />
      </span>
    );
  }

  const current = steps[stepIdx] ?? value;
  const isFinal = stepIdx >= steps.length - 1;
  const wrapped = mode === 'clock' && stepIdx > 0 && steps[stepIdx - 1] === MAX_NUM && current === 1;

  return (
    <span
      className={cls(
        'pfx pfx-counter',
        `by-${by}`,
        climax && 'climax',
        isFinal && 'settled',
        wrapped && 'wrapped',
      )}
      aria-hidden
    >
      <span
        key={stepIdx}
        className={cls('pfx-counter-num', dir > 0 ? 'up' : 'down', isFinal && 'final')}
      >
        {current}
      </span>
      <span className="pfx-counter-bar" />
    </span>
  );
}

export function ClockCounterEffect(props: PlaceEffectProps) {
  return <CounterEffect {...props} mode="clock" />;
}

export function LinearCounterEffect(props: PlaceEffectProps) {
  return <CounterEffect {...props} mode="linear" />;
}
