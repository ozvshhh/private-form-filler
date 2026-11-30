'use client';
import { useEffect, useState } from 'react';
import { X } from 'lucide-react';
import { WorkspaceProvider, useWorkspace } from '../state/workspace';
import { Logo } from './AppHeader';

/** 데스크톱 전용 (D-31): 1280px 미만이거나 모바일 기기면 안내만 */
function DesktopGate({ children }: { children: React.ReactNode }) {
  const [small, setSmall] = useState(false);
  useEffect(() => {
    const mobile = /Android|iPhone|iPad|iPod|Mobile/i.test(navigator.userAgent);
    const check = () => setSmall(mobile || window.innerWidth < 1280);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, []);
  if (small) {
    return (
      <div className="desktop-only">
        <Logo />
        <h1>데스크톱 브라우저에서 열어 주세요</h1>
        <p>이 서비스는 PC의 Chrome·Edge·Safari에서 쓸 수 있어요.</p>
      </div>
    );
  }
  return <>{children}</>;
}

/** 작업 중 새로고침·탭 닫기·다른 사이트 이동 시 확인 (D-30) */
function LeaveGuard() {
  const { files } = useWorkspace();
  const dirty = files.some((f) => f.stage !== 'error' && !f.downloaded);
  useEffect(() => {
    if (!dirty) return;
    const onBeforeUnload = (e: BeforeUnloadEvent) => {
      e.preventDefault();
      e.returnValue = '';
    };
    window.addEventListener('beforeunload', onBeforeUnload);
    return () => window.removeEventListener('beforeunload', onBeforeUnload);
  }, [dirty]);
  return null;
}

function Toast() {
  const { notice, setNotice } = useWorkspace();
  useEffect(() => {
    if (!notice) return;
    const t = setTimeout(() => setNotice(undefined), 7000);
    return () => clearTimeout(t);
  }, [notice, setNotice]);
  if (!notice) return null;
  return (
    <div className="toast" role="status">
      <span>{notice}</span>
      <button onClick={() => setNotice(undefined)} aria-label="닫기">
        <X size={16} strokeWidth={2} />
      </button>
    </div>
  );
}

export default function AppShell({ children }: { children: React.ReactNode }) {
  return (
    <WorkspaceProvider>
      <DesktopGate>
        {children}
        <LeaveGuard />
        <Toast />
      </DesktopGate>
    </WorkspaceProvider>
  );
}
