'use client';
// 가운데 영역: 편집 보기(칸 강조·선택) ↔ 완성본 보기(내려받을 파일 모양)
import { useState } from 'react';
import { Eye, PencilLine } from 'lucide-react';
import type { WorkFile } from '../lib/types';
import CompletedView from './CompletedView';
import DocumentViewer from './DocumentViewer';

export default function ViewerPane({ file }: { file?: WorkFile }) {
  const [mode, setMode] = useState<'edit' | 'final'>('edit');
  const canFinal = !!file && file.stage === 'ready' && file.format !== 'pdf';
  const showFinal = mode === 'final' && canFinal;
  return (
    <div className="viewer-pane">
      {canFinal && (
        <div className="viewer-toolbar">
          <div className="segmented" role="tablist" aria-label="문서 보기 방식">
            <button role="tab" aria-selected={!showFinal} className={!showFinal ? 'on' : ''} onClick={() => setMode('edit')}>
              <PencilLine size={14} strokeWidth={2} /> 편집 보기
            </button>
            <button role="tab" aria-selected={showFinal} className={showFinal ? 'on' : ''} onClick={() => setMode('final')}>
              <Eye size={14} strokeWidth={2} /> 완성본 보기
            </button>
          </div>
          <span className="toolbar-hint">
            {showFinal ? '내려받을 파일과 같은 모양이에요. 값은 오른쪽 칸 목록에서 고쳐요.' : '칸을 누르면 오른쪽에서 값을 고를 수 있어요.'}
          </span>
        </div>
      )}
      {showFinal && file ? <CompletedView file={file} /> : <DocumentViewer file={file} />}
    </div>
  );
}
