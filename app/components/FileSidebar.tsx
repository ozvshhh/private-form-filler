'use client';
import { Plus } from 'lucide-react';
import type { WorkFile } from '../lib/types';
import { unresolved, useWorkspace } from '../state/workspace';
import { useUpload } from './useUpload';

function status(f: WorkFile): { text: string; color: string } {
  if (f.stage === 'error') return { text: '오류', color: 'var(--color-manual-dot)' };
  if (f.stage !== 'ready') return { text: '칸 찾는 중', color: 'var(--color-pending)' };
  const n = unresolved(f).length;
  if (n > 0) return { text: `${n}개 확인 필요`, color: 'var(--color-needs-dot)' };
  return { text: '완료', color: 'var(--color-done-dot)' };
}

export default function FileSidebar() {
  const { files, selectedFileId, select } = useWorkspace();
  const upload = useUpload();
  return (
    <nav className="sidebar" aria-label="파일 목록">
      <div className="sidebar-head">
        <h2 className="panel-title">파일</h2>
      </div>
      <div className="file-list scroll">
        {files.map((f) => {
          const s = status(f);
          return (
            <button
              key={f.id}
              className={`file-card${f.id === selectedFileId ? ' selected' : ''}`}
              onClick={() => select(f.id, undefined)}
              aria-current={f.id === selectedFileId}
            >
              <div className="file-name">{f.name}</div>
              <div className="file-status">
                <span className="dot" style={{ background: s.color }} />
                {s.text}
              </div>
            </button>
          );
        })}
      </div>
      <div className="sidebar-foot">
        <button className="btn btn-dashed btn-block" onClick={upload.openPicker}>
          <Plus size={16} strokeWidth={2} /> 파일 추가
        </button>
        {upload.input}
      </div>
      {upload.modal}
    </nav>
  );
}
