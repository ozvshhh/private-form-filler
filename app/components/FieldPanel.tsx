'use client';
import { useEffect, useState } from 'react';
import { ChevronRight, Circle, CircleCheck, Loader2, RotateCw } from 'lucide-react';
import type { FileStage, WorkFile } from '../lib/types';
import { activeFields, unresolved, useWorkspace } from '../state/workspace';
import FieldCard from './FieldCard';

function AiErrorBanner({ file, message }: { file: WorkFile; message: string }) {
  const { retry } = useWorkspace();
  const [busy, setBusy] = useState(false);
  return (
    <div className="banner" role="status">
      <span>{message}</span>
      <button
        className="btn btn-secondary"
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          try {
            await retry(file.id);
          } finally {
            setBusy(false);
          }
        }}
      >
        {busy ? <Loader2 size={14} className="spin" /> : <RotateCw size={14} strokeWidth={2} />}
        다시 시도
      </button>
    </div>
  );
}

/** 처리 단계 (어디서 무엇을 하는지 보여 준다) */
function Progress({ file }: { file: WorkFile }) {
  const [now, setNow] = useState(Date.now());
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(t);
  }, []);
  const steps: { stage: FileStage; label: string; where: string }[] =
    file.format === 'pdf'
      ? [
          { stage: 'reading', label: '입력 필드 읽기', where: '내 기기' },
          { stage: 'matching', label: '내 정보와 칸 맞추기', where: '칸·키 이름만 AI로' },
        ]
      : [
          ...(file.format === 'hwp' ? [{ stage: 'converting' as FileStage, label: 'HWP를 HWPX로 바꾸기', where: '빈 양식만 서버로' }] : []),
          { stage: 'reading', label: '양식 구조 읽기', where: '내 기기' },
          { stage: 'extracting', label: 'AI로 입력 칸 찾기', where: '빈 양식 구조만 AI로' },
          { stage: 'matching', label: '내 정보와 칸 맞추기', where: '칸·키 이름만 AI로' },
        ];
  const cur = steps.findIndex((s) => s.stage === file.stage);
  const sec = file.startedAt ? Math.max(0, Math.round((now - file.startedAt) / 1000)) : 0;
  return (
    <div className="empty-note progress-wrap">
      <ol className="steps-list" aria-label="처리 단계">
        {steps.map((s, i) => {
          const state = i < cur ? 'done' : i === cur ? 'current' : 'pending';
          return (
            <li key={s.stage} className={state}>
              {state === 'done' ? (
                <CircleCheck size={18} color="var(--color-done)" strokeWidth={2} />
              ) : state === 'current' ? (
                <Loader2 size={18} className="spin" color="var(--color-primary)" />
              ) : (
                <Circle size={18} color="var(--color-pending)" strokeWidth={2} />
              )}
              {s.label}
              <span className="where">{s.where}</span>
            </li>
          );
        })}
      </ol>
      <div className="elapsed">{sec}초 지났어요 · 보통 10초 안팎 걸려요</div>
    </div>
  );
}

export default function FieldPanel({ file }: { file?: WorkFile }) {
  const { selectedFieldId, removeFile, select } = useWorkspace();
  const [filter, setFilter] = useState<'all' | 'open'>('all');
  const fields = file ? activeFields(file) : [];
  const pending = file ? unresolved(file) : [];
  const open = pending.length;
  const total = fields.length;
  const pct = total ? Math.round(((total - open) / total) * 100) : 0;
  const busy = file && file.stage !== 'ready' && file.stage !== 'error';
  // 확인할 칸만 볼 때도 지금 펼친 칸은 남겨 둔다
  const shown = filter === 'open' ? fields.filter((f) => f.status === 'needs' || f.status === 'manual' || f.id === selectedFieldId) : fields;

  const goNext = () => {
    if (!file || !pending.length) return;
    const idx = fields.findIndex((f) => f.id === selectedFieldId);
    const next = pending.find((f) => fields.indexOf(f) > idx) || pending[0];
    select(file.id, next.id);
  };

  return (
    <aside className="field-panel" aria-label="칸 목록">
      <div className="field-panel-head">
        <h2 className="panel-title">칸 목록</h2>
        {file && file.stage === 'ready' && (
          <>
            <div className="progress-line">
              <span>
                확인할 칸 <b className={open ? 'count-open' : 'count-done'}>{open}개</b> · 전체 {total}개
              </span>
              <span className="tnum">{pct}%</span>
            </div>
            <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${pct}%` }} />
            </div>
            <div className="panel-tools">
              <div className="segmented" role="tablist" aria-label="칸 보기">
                <button role="tab" aria-selected={filter === 'all'} className={filter === 'all' ? 'on' : ''} onClick={() => setFilter('all')}>
                  전체 {total}
                </button>
                <button role="tab" aria-selected={filter === 'open'} className={filter === 'open' ? 'on' : ''} onClick={() => setFilter('open')}>
                  확인할 칸 {open}
                </button>
              </div>
              <button className="btn btn-primary btn-sm" disabled={!open} onClick={goNext}>
                다음 확인할 칸 <ChevronRight size={16} strokeWidth={2} />
              </button>
            </div>
          </>
        )}
        {file?.extractFailed && <AiErrorBanner file={file} message={file.extractFailed} />}
        {!file?.extractFailed && file?.matchFailed && <AiErrorBanner file={file} message={file.matchFailed} />}
        {file?.pdf?.status === 'error' && <p className="hint">{file.pdf.error}</p>}
      </div>
      <div className="field-list scroll">
        {!file && <div className="empty-note">파일을 골라 주세요.</div>}
        {busy && <Progress file={file} />}
        {file?.stage === 'error' && (
          <div className="empty-note">
            <p>{file.error}</p>
            <button className="btn btn-secondary" onClick={() => removeFile(file.id)}>
              목록에서 빼기
            </button>
          </div>
        )}
        {file?.stage === 'ready' && total === 0 && <div className="empty-note">찾은 칸이 없어요. 문서 보기에서 셀을 눌러 칸을 추가할 수 있어요.</div>}
        {file?.stage === 'ready' && filter === 'open' && open === 0 && total > 0 && (
          <div className="empty-note">
            <CircleCheck size={22} color="var(--color-done)" />
            <div>확인할 칸을 모두 끝냈어요. 위에서 내려받으면 돼요.</div>
          </div>
        )}
        {file?.stage === 'ready' && shown.map((f) => <FieldCard key={f.id} file={file} field={f} open={selectedFieldId === f.id} />)}
      </div>
    </aside>
  );
}
