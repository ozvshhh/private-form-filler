'use client';
import { useEffect } from 'react';

export default function Modal({
  title,
  children,
  cancelLabel = '취소',
  confirmLabel,
  onCancel,
  onConfirm,
}: {
  title: string;
  children?: React.ReactNode;
  cancelLabel?: string;
  confirmLabel: string;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && onCancel();
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [onCancel]);
  return (
    <div className="modal-backdrop" onClick={onCancel}>
      <div className="modal" role="dialog" aria-modal="true" aria-label={title} onClick={(e) => e.stopPropagation()}>
        <h2>{title}</h2>
        {children}
        <div className="modal-actions">
          <button className="btn btn-secondary" onClick={onCancel}>
            {cancelLabel}
          </button>
          <button className="btn btn-primary" onClick={onConfirm} autoFocus>
            {confirmLabel}
          </button>
        </div>
      </div>
    </div>
  );
}

/** 업로드 경고창 (SRS 6-1): 서버로 보내기 전에 매번 */
export function UploadWarningModal({ onCancel, onConfirm }: { onCancel: () => void; onConfirm: () => void }) {
  return (
    <Modal title="빈 양식만 올려 주세요" confirmLabel="빈 양식이에요, 올릴게요" onCancel={onCancel} onConfirm={onConfirm}>
      <p>칸을 찾기 위해 양식 내용이 서버와 AI로 전송돼요. 이미 개인정보를 적은 파일이라면 올리지 마세요.</p>
    </Modal>
  );
}
