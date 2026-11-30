'use client';
// PDF 양식 보기: 쪽을 그대로 그리고, 입력 필드 위에 칸 상자를 겹친다.
import { useEffect, useMemo, useRef, useState } from 'react';
import { loadPdfJs } from '../lib/document';
import { CHECK_MARK, formatDateDefault } from '../lib/text-fill';
import type { FormField, WorkFile } from '../lib/types';
import { useWorkspace } from '../state/workspace';
import StoredImg from './StoredImg';

const WIDTH = 640;

function PdfPage({ data, index, width, height, children }: { data: ArrayBuffer; index: number; width: number; height: number; children: React.ReactNode }) {
  const ref = useRef<HTMLCanvasElement>(null);
  const scale = WIDTH / width;
  useEffect(() => {
    let cancelled = false;
    void (async () => {
      const pdfjs = await loadPdfJs();
      const doc = await pdfjs.getDocument({ data: new Uint8Array(data.slice(0)) }).promise;
      const page = await doc.getPage(index + 1);
      const ratio = window.devicePixelRatio || 1;
      const vp = page.getViewport({ scale: scale * ratio });
      const canvas = ref.current;
      if (!canvas || cancelled) return;
      canvas.width = vp.width;
      canvas.height = vp.height;
      // 입력 필드의 기본 모양은 그리지 않는다 (칸 상자를 따로 그린다)
      await page.render({ canvas, viewport: vp, annotationMode: pdfjs.AnnotationMode.DISABLE }).promise;
    })();
    return () => {
      cancelled = true;
    };
  }, [data, index, scale]);
  return (
    <div className="paper pdf-page" style={{ width: WIDTH, height: height * scale, padding: 0, position: 'relative' }}>
      <canvas ref={ref} style={{ width: WIDTH, height: height * scale, display: 'block' }} />
      {children}
    </div>
  );
}

function valueText(f: FormField): string {
  const v = f.value;
  if (!v) return '';
  if (f.valueType === 'check') return v.checked ? CHECK_MARK : '';
  if (f.valueType === 'date') return v.date ? formatDateDefault(v.date) : v.text || '';
  return v.text || '';
}

export default function PdfView({ file }: { file: WorkFile }) {
  const { selectedFieldId, select, setExcluded } = useWorkspace();
  const [restore, setRestore] = useState<string | null>(null);
  const model = file.pdfForm!;
  const byWidget = useMemo(() => new Map(file.fields.map((f) => [f.target.id, f])), [file.fields]);

  useEffect(() => {
    if (!selectedFieldId) return;
    document.querySelector(`.viewer [data-field="${selectedFieldId}"]`)?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedFieldId]);

  return (
    <div className="viewer scroll on-bg">
      {model.pages.map((pg, i) => {
        const scale = WIDTH / pg.width;
        return (
          <PdfPage key={i} data={file.data!} index={i} width={pg.width} height={pg.height}>
            {model.widgets
              .filter((w) => w.page === i)
              .map((w) => {
                const f = byWidget.get(w.id);
                if (!f) return null;
                const [x1, y1, x2, y2] = w.rect;
                const style: React.CSSProperties = {
                  position: 'absolute',
                  left: Math.min(x1, x2) * scale,
                  top: (pg.height - Math.max(y1, y2)) * scale,
                  width: Math.abs(x2 - x1) * scale,
                  height: Math.abs(y2 - y1) * scale,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: f.valueType === 'text' || f.valueType === 'date' ? 'flex-start' : 'center',
                  padding: '0 4px',
                  overflow: 'hidden',
                  fontSize: 12,
                  whiteSpace: 'nowrap',
                };
                if (f.excluded) {
                  return (
                    <div key={w.id} style={style} className="pdf-excluded" onClick={() => setRestore(restore === f.id ? null : f.id)}>
                      {restore === f.id && (
                        <div className="popover" onClick={(e) => e.stopPropagation()}>
                          <div className="popover-title">뺀 칸이에요</div>
                          <button
                            className="btn btn-primary"
                            onClick={() => {
                              setExcluded(file.id, f.id, false);
                              select(file.id, f.id);
                              setRestore(null);
                            }}
                          >
                            &lsquo;{f.name}&rsquo; 다시 칸으로
                          </button>
                          <button className="btn-text" onClick={() => setRestore(null)}>
                            닫기
                          </button>
                        </div>
                      )}
                    </div>
                  );
                }
                const text = valueText(f);
                return (
                  <div
                    key={w.id}
                    data-field={f.id}
                    style={style}
                    className={`field-hit st-${f.status}${selectedFieldId === f.id ? ' selected' : ''}`}
                    onClick={() => select(file.id, f.id)}
                    title={f.name}
                  >
                    {f.valueType === 'image' && f.value?.imageId ? (
                      <StoredImg id={f.value.imageId} alt={f.name} className="doc-img" />
                    ) : text ? (
                      <span className="filled">{text}</span>
                    ) : f.status === 'manual' ? (
                      <span className="need-input">입력 필요</span>
                    ) : null}
                  </div>
                );
              })}
          </PdfPage>
        );
      })}
    </div>
  );
}
