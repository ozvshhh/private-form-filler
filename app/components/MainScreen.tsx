'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Loader2, ShieldCheck, Upload, UserCheck, Lock } from 'lucide-react';
import { useWorkspace } from '../state/workspace';
import AppHeader from './AppHeader';
import { useUpload } from './useUpload';

export default function MainScreen() {
  const router = useRouter();
  const { files, startDemo, setNotice } = useWorkspace();
  const [dragging, setDragging] = useState(false);
  const [demoLoading, setDemoLoading] = useState(false);
  // 메인 → 작업은 방문 기록을 쌓는다 (D-30)
  const upload = useUpload(() => router.push('/work'));

  const onDemo = async () => {
    setDemoLoading(true);
    try {
      await startDemo();
      router.push('/work');
    } catch {
      setNotice('예시 양식을 불러오지 못했어요. 다시 시도해 주세요.');
    } finally {
      setDemoLoading(false);
    }
  };

  return (
    <div className="main-screen">
      <AppHeader />
      <main className="main-body">
        <section className="hero">
          <h1>
            서류 양식을 올리면,
            <br />내 정보를 알맞은 칸에 채워 드려요
          </h1>
          <p>같은 정보를 매번 옮겨 적지 마세요. 채우기 어려운 칸은 어떤 칸인지 알려 드리고, 마지막 확인은 직접 하면 돼요.</p>
        </section>

        <section
          className={`dropzone${dragging ? ' dragging' : ''}`}
          onDragOver={(e) => {
            e.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(e) => {
            e.preventDefault();
            setDragging(false);
            upload.request(e.dataTransfer.files);
          }}
        >
          <span className="icon-chip">
            <Upload size={18} strokeWidth={2} />
          </span>
          <div className="dropzone-title">빈 양식 파일을 여기에 끌어다 놓으세요</div>
          <div className="dropzone-actions">
            <button className="btn btn-primary" onClick={upload.openPicker}>
              파일 선택
            </button>
            <button className="btn btn-secondary" onClick={onDemo} disabled={demoLoading}>
              {demoLoading && <Loader2 size={16} className="spin" />}
              체험하기
            </button>
          </div>
          <div className="formats">HWP · HWPX · DOCX · PDF(입력 필드 있는 것) · 한 번에 5개까지</div>
          {upload.input}
        </section>

        {files.length > 0 && (
          <section className="resume">
            <span>작업 중인 파일이 {files.length}개 있어요.</span>
            <button className="btn btn-secondary" onClick={() => router.push('/work')}>
              작업 이어서 하기 <ArrowRight size={16} strokeWidth={2} />
            </button>
          </section>
        )}

        <section className="privacy-cards">
          <div className="privacy-card">
            <span className="icon-chip">
              <Lock size={18} strokeWidth={2} />
            </span>
            <h3>내 정보는 이 기기 안에서만</h3>
            <p>입력한 내 정보와 이미지는 이 브라우저에만 저장해요. 값을 채우는 일도 브라우저 안에서 하고, 채운 파일은 서버에 보내지 않아요.</p>
          </div>
          <div className="privacy-card">
            <span className="icon-chip">
              <ShieldCheck size={18} strokeWidth={2} />
            </span>
            <h3>AI에는 빈 양식과 칸 이름만</h3>
            <p>칸을 찾으려고 빈 양식 내용과 &ldquo;성명&rdquo;, &ldquo;학번&rdquo; 같은 칸 이름만 보내요. 이름이나 계좌 같은 실제 값은 보내지 않아요.</p>
          </div>
          <div className="privacy-card">
            <span className="icon-chip">
              <UserCheck size={18} strokeWidth={2} />
            </span>
            <h3>최종 확인은 내가</h3>
            <p>확인이 필요한 칸과 직접 써야 하는 칸은 따로 표시하고, 남아 있으면 내려받기 전에 알려 드려요.</p>
          </div>
        </section>

        <section className="steps" aria-label="사용 순서">
          <span>
            <span className="step-num">1</span>빈 양식 올리기
          </span>
          <ArrowRight size={16} color="var(--color-text-sub)" />
          <span>
            <span className="step-num">2</span>칸 확인하고 채우기
          </span>
          <ArrowRight size={16} color="var(--color-text-sub)" />
          <span>
            <span className="step-num">3</span>내려받기
          </span>
        </section>
        <p className="steps-note">한 번 입력한 값은 내 정보로 저장되어, 다음 양식부터 자동으로 채워져요.</p>
      </main>
      {upload.modal}
    </div>
  );
}
