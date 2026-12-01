'use client';
// 완성본 보기: 지금 값으로 채운 결과를 실제 렌더러로 그려 보여 준다 (내려받을 파일과 같다).
import { useEffect, useRef, useState } from 'react';
import { Loader2 } from 'lucide-react';
import { buildPreview, type PreviewPage } from '../lib/client/preview';
import type { WorkFile } from '../lib/types';

const WIDTH = 640;

export default function CompletedView({ file }: { file: WorkFile }) {
  const [pages, setPages] = useState<PreviewPage[]>([]);
  const [busy, setBusy] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const seq = useRef(0);
  const pdfReady = file.pdf?.status;

  useEffect(() => {
    const n = ++seq.current;
    setBusy(true);
    // 값을 고치는 동안 너무 자주 그리지 않게 잠깐 기다린다
    const t = setTimeout(async () => {
      try {
        const next = await buildPreview(file);
        if (n !== seq.current) return next.forEach((p) => URL.revokeObjectURL(p.url));
        setPages((old) => {
          old.forEach((p) => URL.revokeObjectURL(p.url));
          return next;
        });
        setError(null);
      } catch (e) {
        if (n === seq.current) setError(e instanceof Error ? e.message : '완성본을 그리지 못했어요.');
      } finally {
        if (n === seq.current) setBusy(false);
      }
    }, 400);
    return () => clearTimeout(t);
    // 파일·칸 값·PDF 준비 상태가 바뀔 때 다시 그린다
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [file.id, file.fields, pdfReady]);

  useEffect(() => () => setPages((old) => (old.forEach((p) => URL.revokeObjectURL(p.url)), [])), []);

  return (
    <div className="viewer scroll on-bg">
      {busy && (
        <div className="preview-status">
          <Loader2 size={14} className="spin" /> {pages.length ? '바뀐 값으로 다시 그리는 중…' : '완성본을 그리는 중이에요…'}
        </div>
      )}
      {error && !busy && <div className="viewer-empty">{error}</div>}
      {!pages.length && busy && <PaperSkeleton />}
      {pages.map((p, i) => (
        // eslint-disable-next-line @next/next/no-img-element
        <img
          key={p.url}
          src={p.url}
          alt={`완성본 ${i + 1}쪽`}
          className="paper preview-page"
          style={{ width: WIDTH, height: (p.height / p.width) * WIDTH, opacity: busy ? 0.6 : 1 }}
        />
      ))}
    </div>
  );
}

/** 읽는 중·그리는 중에 보여 주는 빈 종이 */
export function PaperSkeleton() {
  return (
    <div className="paper skeleton" aria-hidden>
      <div className="sk-line sk-title" />
      {Array.from({ length: 7 }).map((_, i) => (
        <div key={i} className="sk-row">
          <div className="sk-line" style={{ width: '28%' }} />
          <div className="sk-line" style={{ width: '64%' }} />
        </div>
      ))}
      <div className="sk-line" style={{ width: '90%', marginTop: 24 }} />
      <div className="sk-line" style={{ width: '75%' }} />
    </div>
  );
}
