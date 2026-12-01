# 구현 현황과 문서와의 차이

> 기획 문서가 아니다. 현재 코드가 기획과 어디가 다른지 적어, 구현 작업 목록으로 쓴다.
>
> - 기준일: 2026-11-30 (P0 구현 후)

## P0 구현 상태

| 영역 | 상태 | 위치 |
|---|---|---|
| 화면 주소 `/`, `/work`, 뒤로·앞으로 가기, 떠나기 확인, 데스크톱 전용 안내 | 완료 | `app/page.tsx`, `app/work/page.tsx`, `app/components/AppShell.tsx` |
| 업로드 경고창, 5개 제한, 지원 형식 안내 | 완료 | `app/components/useUpload.tsx` |
| HWP → HWPX 변환 (`/api/hwp/convert`, 30초, 내용 로그 없음) | 완료. 실제 HWP로는 아직 안 돌려 봄 | `app/api/hwp/convert/route.ts` |
| HWPX 구조 읽기·문서 보기 | 완료 (D-37) | `app/lib/hwpx/model.ts`, `app/components/DocumentViewer.tsx` |
| AI 칸 추출 (`/api/ai/extract-fields`, 20초) + 규칙 보완 + 실패 시 기본 방식 | 완료 | `app/lib/server/extract-prompt.ts`, `app/lib/fields/extract.ts` |
| 키 추천 (`/api/ai/embed`, 10초), 4가지 칸 상태, 실패 시 이름 일치 | 완료 (D-38) | `app/lib/match/recommend.ts`, `app/lib/client/embeddings.ts` |
| 확인 필요 목록 선택, 직접 입력, 내 정보에 저장, 키 중복 방지 | 완료 | `app/components/FieldCard.tsx`, `app/lib/profile/ops.ts` |
| 여러 파일 값 공유 (저장하면 다른 파일 미확정 칸 다시 추천) | 완료 | `app/state/workspace.tsx` |
| 칸 추가·제외 | 완료 | `DocumentViewer.tsx` (셀 팝오버), `FieldCard.tsx` ("칸 아님") |
| 이미지 (IndexedDB, 다시 그려 EXIF 제거, 칸에 맞춰 줄이고 가운데) | 완료 | `app/lib/client/images.ts`, `app/lib/hwpx/fill.ts` |
| 원본 양식으로 받기 (HWPX), 글자 칸에 맞추기(최소 7pt) | 완료. **한글 프로그램에서 열어 보는 확인은 아직** | `app/lib/hwpx/fill.ts` |
| 미해결 칸 경고 모달 | 완료 | `app/components/WorkScreen.tsx` |
| AI 실패 안내 띠 + 다시 시도 (완료 칸 유지) | 완료 | `FieldPanel.tsx`, `workspace.tsx` |
| 체험하기 (메모리 프로필, 경고창 없음) | 완료 | `workspace.tsx` `startDemo` |
| 호출 제한 (IP당 분당 20회, 429 + Retry-After, 셀 2,000·문자열 200) | 완료 (서버 메모리) | `app/lib/server/rate-limit.ts` |
| DOCX 올리기·채우기 (P2) | 완료. 병합 셀, 라벨 뒤, 날짜, □ 체크, 이미지(word/media + 관계 추가), 글자 줄이기 | `app/lib/docx/model.ts`, `app/lib/docx/fill.ts` |
| DOCX의 PDF로 받기 (P2) | 완료 (D-40). 올린 직후 빈 양식+위치 표시를 서버에서 PDF로 바꿔 두고, 받을 때 브라우저가 그린다. 이후 추가한 칸이 있으면 받을 때 다시 변환 | `app/lib/docx/markers.ts`, `app/api/docx/to-pdf/route.ts`, `app/lib/server/convert.ts`, `app/lib/pdf/docx-pdf.ts` |
| HWP·HWPX의 PDF로 받기 (P1) | 완료 (D-41). 06 동의서 2쪽 약 1.7초 | `app/lib/pdf/hwpx-pdf.ts` |
| PDF 양식 올리기·채우기 (P1) | 완료 (D-42). PDF 쪽 위에 칸 상자를 겹친 보기, 칸 제외·되살리기. 칸 추가는 안 됨 | `app/lib/pdf/form.ts`, `app/components/PdfView.tsx` |
| Lightsail 배포 | 미확인. Docker 이미지 빌드·실행 해 봐야 함 | `Dockerfile`, `docker-compose.yml` |

## 평가 (2026-11-30, `npm run eval`)

| 지표 | 결과 | 목표 |
|---|---|---|
| 칸 찾기 재현율 (AI + 규칙) | 95.5~98.5% (실행마다 다름, 마지막 측정 98.5%). DOCX 시험 양식 14/14. 놓친 칸은 주로 "신청일"을 "작성일"로 부른 이름 차이 | 90% 이상 |
| 기본 방식(AI 없이) 재현율 | 98.1% (HWPX 5개) | — |
| 잘못 찾은 칸 | 양식당 0~1개 (관리번호) | 2개 이하 |
| 값 종류 정확도 | 90.7% | 90% 이상 |
| 처리 시간 (칸 추출) | 양식당 3~9초 (solar-pro4). 06 동의서는 가끔 14~17초 | 15초 이내 |
| 자동 채움 오답 | 체험 프로필 3개 양식에서 0건 | 0건 |

## 남은 일과 차이

| 영역 | 내용 |
|---|---|
| 서식 유지 확인 | 받은 HWPX를 한글에서 열어 표·글꼴·배치, 그림, 줄인 글자 크기 확인 (데모 시나리오 11번) |
| 칸에 맞추기 | 라벨 뒤 칸(`cell-after-label`, `paragraph-after-label`)은 글자를 줄이지 않는다 (같은 글자 묶음의 라벨까지 줄어들기 때문). 넘치면 한글이 줄바꿈 |
| 문단 안 이미지 | "신청자 : (서명)"처럼 문단 안 자리에는 이미지를 넣지 않는다. 표의 빈 셀만 |
| PDF로 받기 (HWPX) | 이미지 PDF라 글자 선택·검색이 안 된다 (D-41) |
| PDF 양식 | 입력 필드 있는 PDF만 (D-42). 입력 필드 없는 PDF(P2), 스캔 PDF는 안 됨. 시험용 PDF(`data/test/08_sample_form.pdf`, `scripts/make-sample-pdf.ts`)로만 확인 |
| PDF 크기 | 나눔고딕 전체를 넣어 DOCX의 PDF·PDF 양식 결과가 2.5MB 이상 커진다 |
| 실제 DOCX | 시험용 DOCX(`data/test/07_sample_form.docx`, `scripts/make-sample-docx.ts`로 생성)로만 확인. Word·한글에서 저장한 DOCX로 확인 필요 (Q13) |
| DOCX 미리보기 | `docx-preview` 대신 HWPX와 같은 HTML 표 보기 (D-37과 같은 방식) |
| 디자인 v2 | 2026-12-01 Toss/Linear 톤으로 전면 개편 (`docs/design/DESIGN.md` v2). 스크롤바는 CSS 스타일만 (v2 문서도 이 방식) |
| 글꼴 | Pretendard Variable을 `pretendard` npm 패키지에서 `globals.css`로 불러온다 (외부 CDN 요청 없음) |
| 옛 코드 | `_legacy/`에 옛 테스트·e2e·임시 스크립트 보관. 빌드·테스트에서 제외. 필요 없으면 삭제 |
| e2e 테스트 | 새 화면용 Playwright 테스트는 아직 없음 (수동 스크립트로 체험 시나리오 확인함) |
| 로컬 DOCX→PDF | macOS에는 LibreOffice가 없어 `SOFFICE_BIN=./scripts/dev/soffice-docker.sh`로 Docker를 대신 쓴다 (`.env.local.example`) |
