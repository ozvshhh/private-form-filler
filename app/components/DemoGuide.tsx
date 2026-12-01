'use client';
// 체험하기 첫 안내: 시연의 핵심 장면 세 곳을 차례로 짚는다. 닫으면 이 창에서는 다시 안 뜬다.
import { useCallback, useEffect, useLayoutEffect, useState } from 'react';
import { X } from 'lucide-react';

const KEY = 'pff.demoGuide.done';

interface Step {
  /** 짚을 곳 (첫 번째로 찾은 요소) */
  target: string;
  /** 말풍선을 놓을 쪽 */
  side: 'left' | 'bottom';
  title: string;
  body: string;
}

const STEPS: Step[] = [
  {
    target: '.field-card:has(.badge-needs)',
    side: 'left',
    title: '주황색은 골라야 하는 칸이에요',
    body: '내 정보에 맞는 값이 여러 개인 칸이에요. 눌러서 이 양식에 맞는 값을 골라 보세요.',
  },
  {
    target: '.field-card:has(.badge-manual)',
    side: 'left',
    title: '빨간색은 직접 쓰는 칸이에요',
    body: "값을 쓰고 '내 정보에 저장'을 켜 두면, 다른 파일의 같은 칸에도 바로 채워져요.",
  },
  {
    target: '.viewer-toolbar .segmented',
    side: 'bottom',
    title: '완성본으로 확인하고 받으세요',
    body: '완성본 보기는 내려받을 파일과 같은 모양이에요. 확인했으면 오른쪽 위에서 내려받으면 돼요.',
  },
];

export default function DemoGuide({ active }: { active: boolean }) {
  const [step, setStep] = useState(0);
  const [done, setDone] = useState(true);
  const [box, setBox] = useState<DOMRect | null>(null);

  useEffect(() => {
    setDone(sessionStorage.getItem(KEY) === '1');
  }, []);

  const close = useCallback(() => {
    sessionStorage.setItem(KEY, '1');
    setDone(true);
  }, []);

  const s = STEPS[step];
  const show = active && !done;

  // 짚을 곳의 위치를 따라간다 (스크롤·창 크기·내용 변화)
  useLayoutEffect(() => {
    if (!show) return;
    let el: Element | null = null;
    const measure = () => {
      el = document.querySelector(s.target);
      setBox(el ? el.getBoundingClientRect() : null);
    };
    measure();
    // 이 단계의 짚을 곳이 보이게 한 번 스크롤
    document.querySelector(s.target)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    const t = setInterval(measure, 300);
    window.addEventListener('resize', measure);
    return () => {
      clearInterval(t);
      window.removeEventListener('resize', measure);
    };
  }, [show, s]);

  useEffect(() => {
    if (!show) return;
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && close();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [show, close]);

  if (!show || !box) return null;
  const W = 300;
  const style: React.CSSProperties =
    s.side === 'left'
      ? { top: Math.max(80, Math.min(box.top, window.innerHeight - 220)), left: Math.max(16, box.left - W - 16), width: W }
      : { top: box.bottom + 12, left: Math.max(16, box.left), width: W };

  return (
    <>
      <div
        className="guide-ring"
        style={{ top: box.top - 4, left: box.left - 4, width: box.width + 8, height: box.height + 8 }}
        aria-hidden
      />
      <div className={`guide-bubble side-${s.side}`} style={style} role="dialog" aria-label="체험하기 안내">
        <div className="guide-head">
          <span className="guide-count">
            {step + 1} / {STEPS.length}
          </span>
          <button className="guide-close" onClick={close} aria-label="안내 닫기">
            <X size={16} strokeWidth={2} />
          </button>
        </div>
        <div className="guide-title">{s.title}</div>
        <p className="guide-body">{s.body}</p>
        <div className="guide-actions">
          <button className="btn-text" onClick={close}>
            건너뛰기
          </button>
          <button
            className="btn btn-primary btn-sm"
            onClick={() => (step + 1 < STEPS.length ? setStep(step + 1) : close())}
          >
            {step + 1 < STEPS.length ? '다음' : '시작하기'}
          </button>
        </div>
      </div>
    </>
  );
}
