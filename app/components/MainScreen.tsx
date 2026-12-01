'use client';
import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { ArrowRight, Ban, CodeXml, FileCheck, FileText, Image as ImageIcon, Laptop, Loader2, Lock, SearchCheck, Server, ServerOff, Upload, UserRound, UserX } from 'lucide-react';
import { useWorkspace } from '../state/workspace';
import AppHeader from './AppHeader';
import { useUpload } from './useUpload';

const FORMATS = ['HWP', 'HWPX', 'DOCX', 'PDF'];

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

  const actions = (
    <div className="dropzone-actions">
      <button className="btn btn-primary btn-lg" onClick={upload.openPicker}>
        <Upload size={18} strokeWidth={2} />
        파일 선택
      </button>
      <button className="btn btn-secondary btn-lg" onClick={onDemo} disabled={demoLoading}>
        {demoLoading && <Loader2 size={16} className="spin" />}
        체험하기
      </button>
    </div>
  );

  return (
    <div className="main-screen">
      <AppHeader />
      <main className="main-bands">
        <div className="band band-bg">
          <div className="band-inner">
        <section className="hero">
          <span className="eyebrow">공모전·장학금·대외활동 서류, 3분이면 끝</span>
          <h1>
            서류 양식을 올리면,
            <br />내 정보를 <span className="hl">알맞은 칸에</span> 채워 드려요
          </h1>
          <p>같은 정보를 매번 옮겨 적지 마세요. 채우기 어려운 칸은 어떤 칸인지 알려 드리고, 마지막 확인은 직접 하면 돼요.</p>
        </section>

        <section
          className={`dropzone dropzone-lg${dragging ? ' dragging' : ''}`}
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
          <span className="icon-chip icon-chip-lg">
            <FileText size={22} strokeWidth={2} />
          </span>
          <div className="dropzone-title">빈 양식 파일을 여기에 끌어다 놓으세요</div>
          {actions}
          <div className="format-chips" aria-label="지원 형식">
            {FORMATS.map((f) => (
              <span key={f} className="format-chip">
                {f}
              </span>
            ))}
            <span className="formats">PDF는 입력 필드가 있는 것 · 한 번에 5개까지</span>
          </div>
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

        <ul className="trust" aria-label="개인정보 보호">
          <li>
            <Lock size={16} strokeWidth={2} /> 값은 이 기기 안에서만
          </li>
          <li>
            <ServerOff size={16} strokeWidth={2} /> 서버에 저장하지 않아요
          </li>
          <li>
            <UserX size={16} strokeWidth={2} /> 로그인·회원가입 없음
          </li>
          <li>
            <CodeXml size={16} strokeWidth={2} /> 코드 전체 공개
          </li>
        </ul>

          </div>
        </div>
        <div className="band band-white">
          <div className="band-inner">
        <section className="flow" aria-labelledby="flow-title">
          <span className="section-kicker">개인정보</span>
          <h2 id="flow-title" className="section-title">
            이름·학번·계좌는 어디에도 보내지 않아요
          </h2>
          <p className="section-sub">
            칸을 찾는 데 필요한 빈 양식과 항목 이름만 서버·AI로 보내요. 값을 넣고 파일을 만드는 일은 모두 내 브라우저 안에서 해요.
          </p>
          <div className="flow-grid">
            <div className="flow-box">
              <div className="flow-head">
                <span className="icon-chip">
                  <Laptop size={18} strokeWidth={2} />
                </span>
                내 기기에만 남는 것
              </div>
              <ul>
                <li>
                  <UserRound size={16} strokeWidth={2} /> 입력한 내 정보 (이름·학번·연락처·계좌 등)
                </li>
                <li>
                  <ImageIcon size={16} strokeWidth={2} /> 서명·통장사본 같은 이미지
                </li>
                <li>
                  <FileCheck size={16} strokeWidth={2} /> 값을 채운 파일
                </li>
              </ul>
            </div>
            <div className="flow-mid" aria-hidden>
              <span className="flow-line" />
              <span className="flow-tag">
                <Ban size={14} strokeWidth={2} /> 값은 보내지 않아요
              </span>
              <span className="flow-line" />
            </div>
            <div className="flow-box">
              <div className="flow-head">
                <span className="icon-chip">
                  <Server size={18} strokeWidth={2} />
                </span>
                서버·AI로 가는 것
              </div>
              <ul>
                <li>
                  <FileText size={16} strokeWidth={2} /> 빈 양식의 구조 (칸을 찾기 위해)
                </li>
                <li>
                  <FileText size={16} strokeWidth={2} /> &ldquo;성명&rdquo;·&ldquo;학번&rdquo; 같은 칸 이름과 내 정보의 항목 이름
                </li>
                <li>
                  <FileText size={16} strokeWidth={2} /> 빈 HWP·DOCX 파일 (형식 변환만 하고 저장하지 않아요)
                </li>
              </ul>
            </div>
          </div>
          <div className="verify">
            <span className="icon-chip">
              <SearchCheck size={18} strokeWidth={2} />
            </span>
            <div>
              <div className="verify-title">말만 믿지 말고 직접 확인해 보세요</div>
              <p>
                브라우저 개발자 도구(F12)의 <b>네트워크</b> 탭을 열고 써 보면, 서버로 가는 요청이 아래 네 가지뿐인 것을 볼 수 있어요. 어디에도 내 정보 값은 없어요.
              </p>
              <ul className="verify-list">
                <li>
                  <code>/api/ai/extract-fields</code> 빈 양식 구조
                </li>
                <li>
                  <code>/api/ai/embed</code> 칸 이름·항목 이름
                </li>
                <li>
                  <code>/api/hwp/convert</code> 빈 HWP 파일
                </li>
                <li>
                  <code>/api/docx/to-pdf</code> 빈 DOCX 파일
                </li>
              </ul>
            </div>
          </div>
        </section>

          </div>
        </div>
        <div className="band band-soft">
          <div className="band-inner">
        <div className="section-head">
          <span className="section-kicker">결과 미리보기</span>
          <h2 className="section-title">빈 양식이 이렇게 채워져요</h2>
        </div>
        <section className="compare" aria-label="빈 양식과 채운 결과 비교">
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/before.jpg" alt="값이 비어 있는 신청서 양식" width={640} height={397} />
            <figcaption>올린 빈 양식</figcaption>
          </figure>
          <div className="compare-arrow">
            <span className="icon-chip">
              <ArrowRight size={18} strokeWidth={2} />
            </span>
            <span>
              AI가 칸을 찾고
              <br />
              내 정보로 채워요
            </span>
          </div>
          <figure>
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/landing/after.jpg" alt="성명, 학번, 연락처가 채워진 같은 양식" width={640} height={397} />
            <figcaption>내려받는 결과 · 원본 서식 그대로</figcaption>
          </figure>
        </section>
        <p className="compare-note">체험용 가상 정보(홍길동)로 채운 화면이에요.</p>

        <div className="section-head section-head-gap">
          <span className="section-kicker">사용 순서</span>
          <h2 className="section-title">세 단계면 끝나요</h2>
        </div>
        <ol className="steps" aria-label="사용 순서">
          <li className="step-card">
            <span className="step-num">1</span>
            <span className="step-title">빈 양식 올리기</span>
            <p className="step-desc">HWP·HWPX·DOCX·PDF 양식을 끌어다 놓으면 AI가 입력 칸을 찾아요.</p>
          </li>
          <li className="step-card">
            <span className="step-num">2</span>
            <span className="step-title">칸 확인하고 채우기</span>
            <p className="step-desc">내 정보가 알맞은 칸에 들어가요. 헷갈리는 칸만 골라 확인하면 돼요.</p>
          </li>
          <li className="step-card">
            <span className="step-num">3</span>
            <span className="step-title">내려받기</span>
            <p className="step-desc">원본 서식 그대로, 또는 PDF로 받아 바로 제출하세요.</p>
          </li>
        </ol>
        <p className="steps-note">한 번 입력한 값은 내 정보로 저장되어, 다음 양식부터 자동으로 채워져요. 최종 확인은 언제나 직접 해요.</p>

          </div>
        </div>
        <div className="band band-bg">
          <div className="band-inner">
        <section className="closing">
          <h2 className="section-title">로그인 없이 바로 써 보세요</h2>
          <p className="section-sub">예시 양식 3개와 가상 프로필로 전체 흐름을 3분 안에 볼 수 있어요.</p>
          <div className="dropzone-actions">
            <button className="btn btn-primary btn-lg" onClick={onDemo} disabled={demoLoading}>
              {demoLoading && <Loader2 size={16} className="spin" />}
              체험하기 <ArrowRight size={18} strokeWidth={2} />
            </button>
            <button className="btn btn-secondary btn-lg" onClick={upload.openPicker}>
              내 양식 올리기
            </button>
          </div>
        </section>
          </div>
        </div>
      </main>
      <footer className="site-footer">
        <span>private-form-filler</span>
        <span>·</span>
        <span>내 정보는 이 브라우저에만 저장돼요</span>
        <span>·</span>
        <a href="https://github.com/ozvshhh/private-form-filler" target="_blank" rel="noreferrer">
          GitHub
        </a>
      </footer>
      {upload.modal}
    </div>
  );
}
