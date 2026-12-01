'use client';
// 문서 보기: HWPX 구조를 HTML 표로 그린다. 칸을 강조·선택하고, 셀을 눌러 칸을 추가·되살린다 (D-24).
import { useEffect, useMemo, useState } from 'react';
import { suggestNameForCell } from '../lib/fields/extract';
import { CHECK_MARK, fillCheckBox, formatDateDefault, locateAfterLabel, locateDate } from '../lib/text-fill';
import type { DocCell, DocParagraph, DocTable, FieldValueType, FormField, WorkFile } from '../lib/types';
import { useWorkspace } from '../state/workspace';
import { PaperSkeleton } from './CompletedView';
import PdfView from './PdfView';
import StoredImg from './StoredImg';

const TYPE_LABEL: Record<FieldValueType, string> = { text: '텍스트', image: '이미지', check: '체크', date: '날짜' };

function displayValue(f: FormField): string {
  const v = f.value;
  if (!v) return '';
  if (f.valueType === 'check') return v.checked ? CHECK_MARK : '';
  if (f.valueType === 'date') return v.date ? formatDateDefault(v.date) : v.text || '';
  return v.text || '';
}

function dateDisplay(f: FormField, original: string): string {
  const v = f.value;
  if (!v) return original;
  if (v.date) {
    const [y, m, d] = v.date.split('-').map((x) => String(parseInt(x, 10)));
    return /년/.test(original) ? `${y}년 ${m}월 ${d}일` : `${y}. ${m}. ${d}.`;
  }
  return v.text || original;
}

interface Ctx {
  file: WorkFile;
  byTarget: Map<string, FormField[]>;
  selectedFieldId?: string;
  onSelect: (id: string) => void;
}

function FieldSpan({ f, ctx, children }: { f: FormField; ctx: Ctx; children: React.ReactNode }) {
  return (
    <span
      className={`field-hit st-${f.status}${ctx.selectedFieldId === f.id ? ' selected' : ''}`}
      data-field={f.id}
      onClick={(e) => {
        e.stopPropagation();
        ctx.onSelect(f.id);
      }}
    >
      {children}
    </span>
  );
}

function locate(text: string, f: FormField): [number, number] | null {
  if (f.target.kind === 'date-pattern') return locateDate(text);
  if (f.target.kind !== 'cell' && f.target.labelText) return locateAfterLabel(text, f.target.labelText);
  return null;
}

/** 셀 안 칸을 처음 들어맞는 문단에 배정한다 (채우기와 같은 규칙) */
function assignToParagraphs(paragraphs: DocParagraph[], fields: FormField[]): Map<string, FormField[]> {
  const out = new Map<string, FormField[]>();
  for (const f of fields) {
    const p = paragraphs.find((x) => locate(x.text, f));
    if (!p) continue;
    out.set(p.id, [...(out.get(p.id) || []), f]);
  }
  return out;
}

/** 문단 글자 안에 라벨 뒤·날짜 자리 칸을 끼워 넣는다 */
function ParagraphText({ text, fields, ctx }: { text: string; fields: FormField[]; ctx: Ctx }) {
  type Mark = { start: number; end: number; f: FormField };
  const marks: Mark[] = [];
  for (const f of fields) {
    const range = locate(text, f);
    if (!range || marks.some((m) => range[0] < m.end && m.start < range[1])) continue;
    marks.push({ start: range[0], end: range[1], f });
  }
  if (!marks.length) return <>{text}</>;
  marks.sort((a, b) => a.start - b.start);
  const out: React.ReactNode[] = [];
  let pos = 0;
  marks.forEach((m, i) => {
    out.push(text.slice(pos, m.start));
    const original = text.slice(m.start, m.end);
    let inner: React.ReactNode;
    if (m.f.target.kind === 'date-pattern') inner = m.f.value ? <span className="filled">{dateDisplay(m.f, original)}</span> : original;
    else {
      const v = displayValue(m.f);
      inner = v ? <span className="filled"> {v} </span> : <span className="need-input"> [{m.f.name}] </span>;
    }
    out.push(
      <FieldSpan key={i} f={m.f} ctx={ctx}>
        {inner}
      </FieldSpan>,
    );
    pos = m.end;
  });
  out.push(text.slice(pos));
  return <>{out}</>;
}

function Paragraph({ p, ctx, fields }: { p: DocParagraph; ctx: Ctx; fields: FormField[] }) {
  const own = [...fields, ...(ctx.byTarget.get(p.id) || []).filter((f) => !f.excluded)];
  const parts: React.ReactNode[] = [];
  let textBuf = '';
  const flush = (k: string) => {
    if (textBuf) parts.push(<ParagraphText key={k} text={textBuf} fields={own} ctx={ctx} />);
    textBuf = '';
  };
  p.items.forEach((it, i) => {
    if (it.t === 'text') textBuf += it.text;
    else if (it.t === 'pic') {
      flush(`t${i}`);
      parts.push(
        <span key={`pic${i}`} className="pic-placeholder">
          그림
        </span>,
      );
    } else {
      flush(`t${i}`);
      parts.push(<Table key={`tb${i}`} table={it.table} ctx={ctx} />);
    }
  });
  flush('end');
  return <div className="doc-p">{parts}</div>;
}

function CellPopover({
  cell,
  ctx,
  excluded,
  onClose,
}: {
  cell: DocCell;
  ctx: Ctx;
  excluded: FormField[];
  onClose: () => void;
}) {
  const { addField, setExcluded } = useWorkspace();
  const [name, setName] = useState(() => (ctx.file.doc ? suggestNameForCell(ctx.file.doc, cell.id) : ''));
  const [type, setType] = useState<FieldValueType>('text');
  return (
    <div className="popover" onClick={(e) => e.stopPropagation()}>
      {excluded.length > 0 ? (
        <>
          <div className="popover-title">뺀 칸이에요</div>
          {excluded.map((f) => (
            <button
              key={f.id}
              className="btn btn-primary"
              onClick={() => {
                setExcluded(ctx.file.id, f.id, false);
                ctx.onSelect(f.id);
                onClose();
              }}
            >
              &lsquo;{f.name}&rsquo; 다시 칸으로
            </button>
          ))}
        </>
      ) : (
        <>
          <div className="popover-title">이 셀을 칸으로 추가</div>
          <input
            className="input"
            value={name}
            placeholder="칸 이름"
            aria-label="칸 이름"
            autoFocus
            onChange={(e) => setName(e.target.value)}
          />
          <div className="chips">
            {(Object.keys(TYPE_LABEL) as FieldValueType[]).map((t) => (
              <button key={t} className={`chip${type === t ? ' selected' : ''}`} onClick={() => setType(t)}>
                {TYPE_LABEL[t]}
              </button>
            ))}
          </div>
          <button
            className="btn btn-primary"
            disabled={!name.trim()}
            onClick={() => {
              void addField(ctx.file.id, cell.id, name, type);
              onClose();
            }}
          >
            칸으로 추가
          </button>
        </>
      )}
      <button className="btn-text" onClick={onClose}>
        닫기
      </button>
    </div>
  );
}

function Cell({ cell, ctx, width }: { cell: DocCell; ctx: Ctx; width: number }) {
  const [popover, setPopover] = useState(false);
  const all = ctx.byTarget.get(cell.id) || [];
  const active = all.filter((f) => !f.excluded);
  const excluded = all.filter((f) => f.excluded);
  const whole = active.find((f) => f.target.kind === 'cell');
  const inline = active.filter((f) => f.target.kind !== 'cell');
  const perPara = assignToParagraphs(cell.paragraphs, inline);
  const empty = !cell.text.trim();

  const style: React.CSSProperties = { width: `${width}%` };
  const nested = cell.paragraphs.some((p) => p.items.some((i) => i.t === 'table'));

  if (whole) {
    const f = whole;
    let content: React.ReactNode;
    if (f.valueType === 'image') {
      content = f.value?.imageId ? <StoredImg id={f.value.imageId} className="doc-img" alt={f.name} /> : null;
    } else if (f.valueType === 'check' && cell.text.includes('□')) {
      content = f.value?.checked ? fillCheckBox(cell.text, f.target.labelText) : cell.text;
    } else {
      const v = displayValue(f);
      content = v ? <span className="filled" style={{ whiteSpace: 'pre-wrap' }}>{v}</span> : null;
    }
    if (!content && f.status === 'manual') content = <span className="need-input">입력 필요</span>;
    return (
      <td
        rowSpan={cell.rowSpan}
        colSpan={cell.colSpan}
        style={{ ...style, textAlign: f.valueType === 'check' || f.valueType === 'image' ? 'center' : undefined }}
        className={`field-hit st-${f.status}${ctx.selectedFieldId === f.id ? ' selected' : ''}`}
        data-field={f.id}
        onClick={() => ctx.onSelect(f.id)}
      >
        {content}
      </td>
    );
  }

  const isLabel = !inline.length && !empty && cell.text.length <= 20 && !nested;
  return (
    <td
      rowSpan={cell.rowSpan}
      colSpan={cell.colSpan}
      style={style}
      className={`${isLabel ? 'label ' : ''}${!inline.length && !nested ? 'cell-plain' : ''}`}
      onClick={() => !inline.length && !nested && setPopover(true)}
    >
      {cell.paragraphs.map((p) => (
        <Paragraph key={p.id} p={p} ctx={ctx} fields={perPara.get(p.id) || []} />
      ))}
      {popover && <CellPopover cell={cell} ctx={ctx} excluded={excluded} onClose={() => setPopover(false)} />}
    </td>
  );
}

function Table({ table, ctx }: { table: DocTable; ctx: Ctx }) {
  // 열 너비: colSpan 1인 셀에서 구한다
  const cols = useMemo(() => {
    const n = Math.max(1, table.colCnt);
    const w: number[] = new Array(n).fill(0);
    for (const c of table.cells) if (c.colSpan === 1 && c.col < n && !w[c.col]) w[c.col] = c.width;
    const known = w.reduce((a, b) => a + b, 0);
    const missing = w.filter((x) => !x).length;
    const rest = missing ? Math.max(0, (table.width || known) - known) / missing : 0;
    const filled = w.map((x) => x || rest || 1);
    const total = filled.reduce((a, b) => a + b, 0) || 1;
    return filled.map((x) => (x / total) * 100);
  }, [table]);
  const rows: DocCell[][] = [];
  for (const c of table.cells) (rows[c.row] ||= []).push(c);
  return (
    <table className="doc-table">
      <colgroup>
        {cols.map((w, i) => (
          <col key={i} style={{ width: `${w}%` }} />
        ))}
      </colgroup>
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r
              .sort((a, b) => a.col - b.col)
              .map((c) => (
                <Cell key={c.id} cell={c} ctx={ctx} width={cols.slice(c.col, c.col + c.colSpan).reduce((a, b) => a + b, 0)} />
              ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export default function DocumentViewer({ file }: { file?: WorkFile }) {
  const { selectedFieldId, select } = useWorkspace();
  const byTarget = useMemo(() => {
    const m = new Map<string, FormField[]>();
    for (const f of file?.fields || []) {
      const list = m.get(f.target.id) || [];
      list.push(f);
      m.set(f.target.id, list);
    }
    return m;
  }, [file?.fields]);

  // 칸 목록에서 고른 칸을 문서에서 보이게
  useEffect(() => {
    if (!selectedFieldId) return;
    const el = document.querySelector(`.viewer [data-field="${selectedFieldId}"]`);
    el?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
  }, [selectedFieldId]);

  if (!file) return <div className="viewer scroll on-bg"><div className="viewer-empty">왼쪽에서 파일을 골라 주세요.</div></div>;
  if (!file.doc) {
    return (
      <div className="viewer scroll on-bg">
        {file.stage === 'error' ? <div className="viewer-empty">{file.error}</div> : <PaperSkeleton />}
      </div>
    );
  }
  if (file.format === 'pdf' && file.pdfForm && file.data) return <PdfView file={file} />;
  const ctx: Ctx = { file, byTarget, selectedFieldId, onSelect: (id) => select(file.id, id) };
  return (
    <div className="viewer scroll on-bg">
      {file.doc.sections.map((sec, i) => (
        <div className="paper" key={i}>
          {sec.map((p) => (
            <Paragraph key={p.id} p={p} ctx={ctx} fields={[]} />
          ))}
        </div>
      ))}
    </div>
  );
}
