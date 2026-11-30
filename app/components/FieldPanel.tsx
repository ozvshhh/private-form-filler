'use client';
import { useState } from 'react';
import { Loader2, RotateCw } from 'lucide-react';
import type { WorkFile } from '../lib/types';
import { activeFields, unresolved, useWorkspace } from '../state/workspace';
import FieldCard from './FieldCard';

const STAGE_TEXT: Record<string, string> = {
  converting: 'HWP를 HWPX로 바꾸는 중이에요…',
  reading: '양식을 읽는 중이에요…',
  extracting: 'AI가 입력 칸을 찾는 중이에요…',
  matching: '내 정보와 칸을 맞춰 보는 중이에요…',
};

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

export default function FieldPanel({ file }: { file?: WorkFile }) {
  const { selectedFieldId, removeFile } = useWorkspace();
  const fields = file ? activeFields(file) : [];
  const open = file ? unresolved(file).length : 0;
  const total = fields.length;
  const pct = total ? Math.round(((total - open) / total) * 100) : 0;
  const busy = file && file.stage !== 'ready' && file.stage !== 'error';

  return (
    <aside className="field-panel" aria-label="칸 목록">
      <div className="field-panel-head">
        <h2 className="panel-title">칸 목록</h2>
        {file && file.stage === 'ready' && (
          <>
            <div className="progress-line">
              <span>
                확인할 칸 <b style={{ color: open ? 'var(--color-needs)' : 'var(--color-done)' }}>{open}개</b> · 전체 {total}개
              </span>
              <span>{pct}%</span>
            </div>
            <div className="progress" role="progressbar" aria-valuenow={pct} aria-valuemin={0} aria-valuemax={100}>
              <span style={{ width: `${pct}%` }} />
            </div>
          </>
        )}
        {file?.extractFailed && <AiErrorBanner file={file} message={file.extractFailed} />}
        {!file?.extractFailed && file?.matchFailed && <AiErrorBanner file={file} message={file.matchFailed} />}
        {file?.pdf?.status === 'error' && <p className="hint">{file.pdf.error}</p>}
      </div>
      <div className="field-list scroll">
        {!file && <div className="empty-note">파일을 골라 주세요.</div>}
        {busy && (
          <div className="empty-note">
            <Loader2 size={20} className="spin" />
            <div>{STAGE_TEXT[file.stage]}</div>
          </div>
        )}
        {file?.stage === 'error' && (
          <div className="empty-note">
            <p>{file.error}</p>
            <button className="btn btn-secondary" onClick={() => removeFile(file.id)}>
              목록에서 빼기
            </button>
          </div>
        )}
        {file?.stage === 'ready' && total === 0 && <div className="empty-note">찾은 칸이 없어요. 문서 보기에서 셀을 눌러 칸을 추가할 수 있어요.</div>}
        {file?.stage === 'ready' && fields.map((f) => <FieldCard key={f.id} file={file} field={f} open={selectedFieldId === f.id} />)}
      </div>
    </aside>
  );
}
