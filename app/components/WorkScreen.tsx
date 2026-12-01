'use client';
import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { Download, Loader2 } from 'lucide-react';
import { unresolved, useWorkspace } from '../state/workspace';
import AppHeader from './AppHeader';
import DemoGuide from './DemoGuide';
import ViewerPane from './ViewerPane';
import FieldPanel from './FieldPanel';
import FileSidebar from './FileSidebar';
import Modal from './Modal';

export default function WorkScreen() {
  const router = useRouter();
  const { files, selectedFileId, demo, download, downloadPdf, select, setNotice } = useWorkspace();
  const file = files.find((f) => f.id === selectedFileId) || files[0];
  const [warn, setWarn] = useState<null | 'original' | 'pdf'>(null);
  const [busy, setBusy] = useState(false);

  // 작업할 파일이 없으면 메인 화면으로 (D-30)
  useEffect(() => {
    if (!files.length) router.replace('/');
  }, [files.length, router]);

  useEffect(() => {
    if (file && file.id !== selectedFileId) select(file.id, undefined);
  }, [file, selectedFileId, select]);

  if (!files.length) return null;

  const pending = file ? unresolved(file) : [];
  const ready = file?.stage === 'ready';

  const doDownload = async (kind: 'original' | 'pdf') => {
    if (!file) return;
    setWarn(null);
    setBusy(true);
    try {
      if (kind === 'pdf') await downloadPdf(file.id);
      else await download(file.id);
    } catch (e) {
      setNotice(kind === 'pdf' && e instanceof Error && e.message ? e.message : '파일을 만들지 못했어요. 다시 시도해 주세요.');
    } finally {
      setBusy(false);
    }
  };
  const request = (kind: 'original' | 'pdf') => (pending.length ? setWarn(kind) : void doDownload(kind));
  const pdfFailed = file?.pdf?.status === 'error';

  return (
    <div className="work-screen">
      <AppHeader demo={demo}>
        <button
          className="btn btn-secondary"
          disabled={!ready || busy || pdfFailed}
          title={pdfFailed ? file?.pdf?.error : undefined}
          onClick={() => request('pdf')}
        >
          PDF로 받기
        </button>
        <button className="btn btn-primary" disabled={!ready || busy} onClick={() => request('original')}>
          {busy ? <Loader2 size={16} className="spin" /> : <Download size={16} strokeWidth={2} />}
          원본 양식으로 받기
        </button>
      </AppHeader>
      <div className="work-body">
        <FileSidebar />
        <ViewerPane file={file} />
        <FieldPanel file={file} />
      </div>
      <DemoGuide active={demo && ready && !warn} />
      {warn && (
        <Modal
          title={`아직 확인하지 않은 칸이 ${pending.length}개 있어요`}
          confirmLabel="그래도 받기"
          onCancel={() => setWarn(null)}
          onConfirm={() => void doDownload(warn)}
        >
          <p>그래도 받을까요?</p>
          <ul>
            {pending.slice(0, 5).map((f) => (
              <li key={f.id}>{f.name}</li>
            ))}
            {pending.length > 5 && <li>외 {pending.length - 5}개</li>}
          </ul>
        </Modal>
      )}
    </div>
  );
}
