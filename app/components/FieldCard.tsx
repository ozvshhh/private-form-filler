'use client';
import { useEffect, useRef, useState } from 'react';
import { ImagePlus, Loader2 } from 'lucide-react';
import { CHECK_MARK, formatDateDefault, todayIso } from '../lib/text-fill';
import type { Candidate, FieldStatus, FieldValue, FormField, ProfileItem, WorkFile } from '../lib/types';
import { useWorkspace } from '../state/workspace';
import StoredImg from './StoredImg';

export const STATUS_LABEL: Record<FieldStatus, string> = {
  auto: '자동 채움',
  needs: '확인 필요',
  manual: '직접 입력 필요',
  done: '완료',
};

export function valueSummary(f: FormField): string {
  const v = f.value;
  if (!v) return '';
  if (f.valueType === 'check') return v.checked ? `${CHECK_MARK} 체크함` : '체크 안 함';
  if (f.valueType === 'image') return v.imageId ? '이미지 1장' : '';
  if (f.valueType === 'date') return v.date ? formatDateDefault(v.date) : v.text || '';
  return v.text || '';
}

const LONG_RE = /계획|내용|동기|보고서|일정|목적|성격|소개|활동|사유|의견/;

function hintFor(f: FormField): string {
  if (f.status === 'needs' && f.reason) return f.reason;
  if (f.status === 'manual') {
    if (f.valueType === 'check') return '양식 내용을 확인하고 직접 체크해 주세요.';
    if (f.valueType === 'image') return '저장된 이미지에서 고르거나 새 이미지를 올려 주세요.';
    if (f.valueType === 'date') return '날짜를 골라 주세요. 오늘 날짜를 먼저 넣어 두었어요.';
    return '내 정보에 맞는 값이 없어요. 직접 써 주세요.';
  }
  if (f.status === 'auto') return `내 정보의 '${f.source?.key}' 값을 넣었어요. 다르면 바꿔 주세요.`;
  return '확정한 값이에요. 다시 고르거나 고칠 수 있어요.';
}

/** 이미지 칸: 저장된 이미지 전부 (D-17: 한 칸에 한 장) */
function imageCandidates(profile: ProfileItem[]): Candidate[] {
  return profile
    .filter((p) => p.type === 'image')
    .flatMap((p) => p.values.filter((v) => v.imageId).map((v) => ({ key: p.key, similarity: 0, valueId: v.id, imageId: v.imageId })));
}

export default function FieldCard({ file, field, open }: { file: WorkFile; field: FormField; open: boolean }) {
  const { select, chooseCandidate, applyValue, setExcluded, uploadImage, profile, demo } = useWorkspace();
  const ref = useRef<HTMLDivElement>(null);
  const [direct, setDirect] = useState(false);
  const [text, setText] = useState('');
  const [date, setDate] = useState(todayIso());
  const [checked, setChecked] = useState(true);
  const [imageId, setImageId] = useState<string | undefined>();
  const [save, setSave] = useState(true);
  const [uploading, setUploading] = useState(false);

  // 펼칠 때 입력값 준비
  useEffect(() => {
    if (!open) return;
    setDirect(field.status === 'manual');
    setText(field.value?.text ?? '');
    setDate(field.value?.date ?? todayIso());
    setChecked(field.value?.checked ?? true);
    setImageId(field.value?.imageId);
    setSave(true);
    ref.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, field.id]);

  const unresolvedNext = () => {
    const list = file.fields.filter((x) => !x.excluded && x.id !== field.id && (x.status === 'needs' || x.status === 'manual'));
    const idx = file.fields.findIndex((x) => x.id === field.id);
    return list.find((x) => file.fields.indexOf(x) > idx) || list[0];
  };
  const advance = () => select(file.id, unresolvedNext()?.id);

  const pick = (c: Candidate) => {
    chooseCandidate(file.id, field.id, c);
    advance();
  };

  const apply = async () => {
    let value: FieldValue;
    if (field.valueType === 'check') value = { checked };
    else if (field.valueType === 'date') value = { date };
    else if (field.valueType === 'image') value = { imageId };
    else value = { text: text.trim() };
    await applyValue(file.id, field.id, value, save);
    advance();
  };

  const candidates = field.valueType === 'image' ? imageCandidates(profile) : field.candidates;
  const multiKey = new Set(candidates.map((c) => c.key)).size > 1;
  const selectedValueId = field.source?.valueId;
  const savable = field.valueType === 'text' || field.valueType === 'image';
  const canApply =
    field.valueType === 'text' ? !!text.trim() : field.valueType === 'image' ? !!imageId : field.valueType === 'date' ? !!date : true;
  const summary = valueSummary(field);
  const showInput = direct || field.valueType === 'check' || (field.valueType === 'image' && !!imageId && !candidates.some((c) => c.imageId === imageId));

  return (
    <div ref={ref} className={`field-card${open ? ' open' : ''}`} data-card={field.id}>
      <button className="field-card-head" onClick={() => select(file.id, open ? undefined : field.id)} aria-expanded={open}>
        <div className="field-card-main">
          <div className="field-card-name">{field.name}</div>
          <div className="field-card-value">{summary || '값을 입력하세요'}</div>
        </div>
        <span className={`badge badge-${field.status}`}>{STATUS_LABEL[field.status]}</span>
      </button>

      {open && (
        <div className="field-card-body">
          <p className="hint">{hintFor(field)}</p>

          {field.valueType !== 'check' && (
            <div className="chips">
              {candidates.map((c) =>
                c.imageId ? (
                  <button
                    key={c.valueId}
                    className={`chip chip-img${selectedValueId === c.valueId || imageId === c.imageId ? ' selected' : ''}`}
                    onClick={() => pick(c)}
                    title={c.key}
                    aria-label={`${c.key} 이미지`}
                  >
                    <StoredImg id={c.imageId} alt={c.key} />
                  </button>
                ) : (
                  <button
                    key={c.valueId}
                    className={`chip${selectedValueId === c.valueId ? ' selected' : ''}`}
                    onClick={() => pick(c)}
                    title={c.text}
                  >
                    {multiKey ? `${c.key} · ${c.text}` : c.text}
                  </button>
                ),
              )}
              {field.valueType !== 'image' && (
                <button className={`chip dashed${direct ? ' selected' : ''}`} onClick={() => setDirect(true)}>
                  직접 입력
                </button>
              )}
            </div>
          )}

          {field.valueType === 'image' && (
            <>
              <label className="btn btn-dashed btn-block">
                {uploading ? <Loader2 size={16} className="spin" /> : <ImagePlus size={16} strokeWidth={2} />}
                새 이미지 올리기
                <input
                  type="file"
                  accept="image/png,image/jpeg,image/webp,image/gif,image/bmp"
                  className="sr-only"
                  onChange={async (e) => {
                    const f = e.target.files?.[0];
                    e.target.value = '';
                    if (!f) return;
                    setUploading(true);
                    try {
                      setImageId(await uploadImage(f));
                      setDirect(true);
                    } finally {
                      setUploading(false);
                    }
                  }}
                />
              </label>
              {showInput && imageId && <StoredImg id={imageId} className="img-preview" alt="올린 이미지 미리보기" />}
              <p className="hint">이미지는 이 기기 안에서만 쓰이고, AI에는 보내지 않아요.</p>
            </>
          )}

          {showInput && field.valueType === 'text' && (
            LONG_RE.test(field.name) ? (
              <textarea className="input" value={text} autoFocus rows={3} onChange={(e) => setText(e.target.value)} aria-label={field.name} />
            ) : (
              <input
                className="input"
                value={text}
                autoFocus
                aria-label={field.name}
                onChange={(e) => setText(e.target.value)}
                onKeyDown={(e) => e.key === 'Enter' && canApply && !e.nativeEvent.isComposing && void apply()}
              />
            )
          )}
          {showInput && field.valueType === 'date' && (
            <input type="date" className="input" value={date} onChange={(e) => setDate(e.target.value)} aria-label={field.name} />
          )}
          {field.valueType === 'check' && (
            <label className="check-row">
              <input type="checkbox" checked={checked} onChange={(e) => setChecked(e.target.checked)} />
              체크하기
            </label>
          )}

          {showInput && savable && (
            <label className="check-row">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)} />
              내 정보에 저장{demo ? ' (체험 중에는 이 창에서만)' : ''}
            </label>
          )}

          <div className="card-foot">
            <button className="btn-text" onClick={() => setExcluded(file.id, field.id, true)}>
              칸 아님
            </button>
            {showInput && (
              <button className="btn btn-primary" disabled={!canApply} onClick={() => void apply()}>
                문서에 적용
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
