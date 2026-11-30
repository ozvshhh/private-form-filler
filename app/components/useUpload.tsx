'use client';
import { useCallback, useRef, useState } from 'react';
import { useWorkspace } from '../state/workspace';
import { UploadWarningModal } from './Modal';

export const ACCEPT = '.hwp,.hwpx,.docx,.pdf';

/** 파일을 고르면 경고창을 띄우고, "올릴게요"를 눌렀을 때만 처리한다 (SRS 6-1) */
export function useUpload(onAdded?: () => void) {
  const { addFiles } = useWorkspace();
  const [pending, setPending] = useState<File[] | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const request = useCallback((files: File[] | FileList | null) => {
    const list = files ? Array.from(files) : [];
    if (list.length) setPending(list);
  }, []);

  const input = (
    <input
      ref={inputRef}
      type="file"
      accept={ACCEPT}
      multiple
      className="sr-only"
      tabIndex={-1}
      aria-hidden
      onChange={(e) => {
        request(e.target.files);
        e.target.value = '';
      }}
    />
  );

  const modal = pending ? (
    <UploadWarningModal
      onCancel={() => setPending(null)}
      onConfirm={() => {
        const n = addFiles(pending);
        setPending(null);
        if (n > 0) onAdded?.();
      }}
    />
  ) : null;

  return { request, openPicker: () => inputRef.current?.click(), input, modal };
}
