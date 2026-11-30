# private-form-filler 디자인 시스템

> 기준: `docs/SRS/requirements.md`. 최종 정리 2026-11-30.
> 시안 HTML(`start-screen.html`, `work-screen.html`)과 PNG는 2026-11-30 결정 **이전** 시안이다. 시안과 이 문서가 다르면 이 문서를 따른다. 시안에서 바뀐 점:
> - 헤더 버튼 "PDF로 변환 / DOCX로 내려받기" → "원본 양식으로 받기 / PDF로 받기"
> - "번호 일부 가리고 넣기", 계좌·통장사본 은행 연동 문구 → 삭제
> - 메인 화면 "예시 양식으로 먼저 써 보기" → "체험하기", 지원 형식에 HWP 추가, 단계 "내 정보 한 번 입력" → "빈 양식 올리기"
> - 업로드 경고창, 내려받기 경고 모달, "내 정보에 저장" 체크박스 추가

이 문서는 private-form-filler 화면을 만들 때 지켜야 할 디자인 규칙이다.
새 화면이나 컴포넌트를 만들 때 여기 정의된 토큰과 컴포넌트만 사용한다. 정의되지 않은 색, 크기, 그림자를 새로 만들지 않는다.

---

## 1. 원칙

1. **차분하고 믿을 수 있게**: 개인정보를 다루는 서비스다. 화려한 장식보다 정돈된 여백과 일관된 색으로 신뢰감을 준다.
2. **사용자가 확인할 곳만 눈에 띄게**: 강한 색(주황, 빨강)은 "확인 필요"와 "직접 입력 필요" 상태에만 쓴다. 나머지는 흰색, 회색, 주 색상만 쓴다.
3. **주 색상은 하나**: 보라(`#635BFF`) 하나만 강조색으로 쓴다.
4. **개인정보 안내는 항상 보이게**: "개인정보는 외부로 전송되지 않으며, 사용자 기기 안에서만 사용됩니다" 배지는 작업 화면 헤더에 항상 표시한다.

---

## 2. 컬러 토큰

```css
:root {
  /* 주 색상 */
  --color-primary: #635BFF;        /* 주 버튼, 선택 테두리, 진행률 막대, 선택된 칩 */
  --color-primary-soft: #EFEEFF;   /* 선택된 항목 배경, 안내 배지 배경 */
  --color-primary-subtle: #F7F6FF; /* 펼쳐진 카드 배경 */
  --color-primary-text: #4B44D6;   /* 연한 면 위의 주 색 글자, 링크 */
  --color-on-primary: #FFFFFF;     /* 주 색상 위의 글자 */

  /* 글자 */
  --color-text: #0A2540;           /* 기본 글자 */
  --color-text-sub: #596171;       /* 보조 글자, 설명 */
  --color-text-muted: #425466;     /* 자동 채움 배지 글자 */

  /* 면과 선 */
  --color-bg: #F6F9FC;             /* 화면 배경, 문서 표의 라벨 칸 */
  --color-surface: #FFFFFF;        /* 헤더, 사이드바, 카드, 문서 종이 */
  --color-border: #E3E8EE;         /* 기본 테두리, 구분선 */
  --color-border-strong: #D5DBE3;  /* 보조 버튼 테두리, 칩 테두리 */
  --color-border-dashed: #8792A2;  /* 점선 버튼(직접 입력, 새 이미지 올리기) */

  /* 상태 */
  --color-auto: #425466;      --color-auto-bg: #F0F3F7;     /* 자동 채움 */
  --color-needs: #9A5300;     --color-needs-bg: #FFF4E5;    /* 확인 필요 */
  --color-manual: #C4161C;    --color-manual-bg: #FDECEC;   /* 직접 입력 필요 */
  --color-done: #0B7A4B;      --color-done-bg: #E6F6EE;     /* 완료 */
  --color-pending: #A3ACB9;                                  /* 대기 중 (점만) */

  /* 스크롤바 */
  --color-scroll-track: #EDF0F5;
  --color-scroll-thumb: #8792A2;
}
```

### 사용 규칙
- 상태 색은 상태 배지, 문서 칸 배경, 파일 상태 점에만 쓴다.
- 상태 글자는 반드시 같은 상태의 배경색 위에 쓴다 (예: `--color-needs` 글자 + `--color-needs-bg` 배경).
- 회색 계열은 위에 정의된 것만 쓴다.

---

## 3. 타이포그래피

- 글꼴: **Noto Sans KR** (Google Fonts), 대체 글꼴 `system-ui, sans-serif`
- 굵기: 400(본문), 500(강조 본문, 버튼), 700(제목, 칸 이름, 주 버튼)만 쓴다.

| 이름 | 크기 | 굵기 | 쓰는 곳 |
|---|---|---|---|
| display | 44px / 1.3 | 700 | 시작 화면 큰 제목 |
| doc-title | 22px | 700 | 문서 제목 |
| title | 16px | 700 | 영역 제목 (파일, 칸 목록), 로고 |
| body | 14px / 1.5 | 400·500 | 본문, 버튼, 칸 이름, 파일명 |
| sub | 13px | 400 | 보조 설명, 칸의 현재 값, 진행 상황 |
| caption | 12px / 1.6 | 400·700 | 안내 문구, 상태 배지 |

---

## 4. 간격, 모서리, 그림자

- 간격 단위: 4px 배수 (4, 8, 12, 16, 20, 24, 28, 40)
- 모서리
  - `--radius-sm: 4px` 문서 안 이미지 미리보기
  - `--radius-md: 8px` 버튼, 입력칸, 파일 카드
  - `--radius-lg: 10px` 칸 목록 카드
  - `--radius-full: 999px` 상태 배지, 추천값 칩, 안내 배지, 진행률 막대
- 그림자
  - 문서 종이에만: `0 6px 20px rgba(50, 50, 93, 0.10)`
  - 그 외에는 그림자 없이 1px `--color-border` 테두리로 구분한다.
- 클릭할 수 있는 요소의 높이는 최소 44px.

---

## 5. 레이아웃

### 작업 화면 (1440 × 900 기준)
```
┌──────────────────────────── 헤더 ─────────────────────────────┐
│ 로고 | 개인정보 안내 배지 |        원본 양식으로 받기 | PDF로 받기  │
├──────────┬───────────────────────────────┬──────────────────┤
│ 파일 목록 │          문서 뷰어              │     칸 목록        │
│  240px   │        남는 폭 전부             │     400px         │
│  고정     │   (종이 최대 폭 640px, 가운데)   │     고정           │
└──────────┴───────────────────────────────┴──────────────────┘
```
- 화면 전체는 스크롤되지 않는다. 세 영역이 각자 안에서 스크롤된다.
- 3단은 줄바꿈하지 않는다.
- 칸 목록의 제목, 진행 상황, 진행률 막대는 위에 고정하고 그 아래 목록만 스크롤한다.

### 시작 화면
- 헤더, 큰 제목과 설명, 업로드 영역(최대 폭 760px), 개인정보 안내 카드 3개(최대 폭 960px), 1-2-3 단계 표시 순서로 가운데 정렬.
- 업로드 영역 안 버튼: "파일 선택"(주 버튼), "체험하기"(보조 버튼).
- 지원 형식 표시: "HWP · HWPX · DOCX · PDF".
- 단계 표시: "1 빈 양식 올리기" → "2 칸 확인하고 채우기" → "3 내려받기". 입력한 값은 다음 양식부터 자동으로 채워진다는 설명을 붙인다.

---

## 6. 컴포넌트

### 버튼
| 종류 | 모양 |
|---|---|
| 주 버튼 | `--color-primary` 배경, 흰 글자, 700, radius 8px, 높이 44px |
| 보조 버튼 | 흰 배경, `--color-border-strong` 테두리, `--color-text` 글자, 500 |
| 점선 버튼 | 흰 배경, 1px 점선 `--color-border-dashed` 테두리 ("+ 파일 추가", "새 이미지 올리기") |

### 안내 배지 (개인정보)
- 자물쇠 선 아이콘 + 문구, `--color-primary-soft` 배경, `--color-primary-text` 글자, 13px 500, radius 999px, 안쪽 여백 8px 14px.

### 상태 배지
- radius 999px, 12px 700, 안쪽 여백 4px 10px, 상태별 글자색과 배경색 쌍 사용.
- 문구: `자동 채움` / `확인 필요` / `직접 입력 필요` / `완료`

### 파일 카드 (왼쪽)
- 파일명(14px 500) + 상태 줄(8px 점 + 12px 글자).
- 상태: `칸 찾는 중` / `N개 확인 필요` / `완료` / `오류`.
- 점 색: 확인 필요 `#C26B00`, 완료 `--color-done`, 칸 찾는 중 `--color-pending`, 오류 `--color-manual`.
- 선택됨: `--color-primary` 테두리 + `--color-primary-soft` 배경.

### 문서 표 칸 (가운데)
| 상태 | 표시 |
|---|---|
| 자동 채움 / 완료 | 흰 배경 |
| 확인 필요 | `--color-needs-bg` 배경 |
| 직접 입력 필요 | `--color-manual-bg` 배경, 값이 없으면 `--color-manual` 색으로 "입력 필요" |
| 선택됨 | `--color-primary-soft` 배경 + `--color-primary` 2px 안쪽 테두리 |
- 라벨 칸은 `--color-bg` 배경, 13px 500. 표 선은 `#DCE1E8`.
- 이미지 칸은 칸 안에 이미지 미리보기(radius 4px)를 넣는다.

### 칸 카드 (오른쪽)
- 접힘: 칸 이름(14px 700), 현재 값(13px, 없으면 "값을 입력하세요"), 오른쪽에 상태 배지.
- 펼침(선택): `--color-primary` 테두리, `--color-primary-subtle` 배경. 안에 안내 문구(12px), 추천값 칩들(확인 필요 칸의 후보 값 목록), 마지막에 "직접 입력" 점선 칩.
- 후보 키가 여러 개면 칩에 키 이름을 앞에 붙인다: "학과 · 컴퓨터공학과".
- "직접 입력"을 누르면 입력칸(`--color-primary` 테두리, radius 8px), "내 정보에 저장" 체크박스(기본 켬, accent `--color-primary`), "문서에 적용" 주 버튼이 나온다.
- 값 종류별 입력: 텍스트는 입력칸, 날짜는 날짜 입력(오늘 날짜 제안), 체크는 체크박스("내 정보에 저장" 없음).
- 이미지 항목: 저장된 이미지 썸네일 칩, 미리보기, "새 이미지 올리기" 점선 버튼, "내 정보에 저장" 체크박스, 안내 "이미지는 이 기기 안에서만 쓰이고, AI에는 보내지 않아요." 한 칸에 이미지 한 장.

### 모달
- 흰 배경, radius 10px, 1px `--color-border` 테두리, 안쪽 여백 24px, 최대 폭 440px. 뒤 배경은 `rgba(10, 37, 64, 0.4)`.
- 제목 16px 700, 본문 14px. 버튼은 오른쪽 정렬: 보조 버튼(취소) + 주 버튼.
- **업로드 경고창**: 제목 "빈 양식만 올려 주세요", 본문 "칸을 찾기 위해 양식 내용이 서버와 AI로 전송돼요. 이미 개인정보를 적은 파일이라면 올리지 마세요.", 버튼 "취소" / "빈 양식이에요, 올릴게요".
- **내려받기 경고**: 제목 "아직 확인하지 않은 칸이 N개 있어요", 본문 "그래도 받을까요?" + 미해결 칸 이름 목록(최대 5개, 나머지는 "외 N개"), 버튼 "취소" / "그래도 받기".

### 안내 띠 (AI 실패)
- 칸 목록 제목 아래, `--color-needs-bg` 배경 + `--color-needs` 글자, 12px, radius 8px. 오른쪽에 "다시 시도" 보조 버튼.

### 체험 중 표시
- 헤더 로고 옆, 상태 배지 모양으로 `--color-primary-soft` 배경 + `--color-primary-text` 글자 "체험 중".

### 추천값 칩
- 높이 44px, 14px, radius 999px.
- 선택됨: `--color-primary` 배경, 흰 글자, 700.
- 기본: 흰 배경, `--color-border-strong` 테두리.

### 칸 추가·제외
- 칸 카드 펼침 하단 오른쪽에 텍스트 버튼 "칸 아님" (13px, `--color-text-sub`, 밑줄 없음, 높이 44px).
- 문서 보기에서 칸이 아닌 셀에 마우스를 올리면 점선 테두리(`--color-border-dashed`). 누르면 셀 옆에 작은 팝오버(흰 배경, 1px `--color-border`, radius 8px): 칸 이름 입력칸 + 값 종류 칩 4개(텍스트·이미지·체크·날짜) + "칸으로 추가" 주 버튼.
- 뺀 칸은 문서 보기에서 일반 셀처럼 흰 배경으로 돌아간다. 누르면 팝오버에 "다시 칸으로".

### 데스크톱 전용 안내
- 화면 가운데에 로고, "데스크톱 브라우저에서 열어 주세요" (16px 700), "이 서비스는 PC의 Chrome·Edge·Safari에서 쓸 수 있어요." (14px `--color-text-sub`).

### 진행률 막대
- 높이 8px, radius 999px, 트랙 `--color-border`, 채움 `--color-primary`.

### 스크롤바
- 기본 스크롤바는 숨기고 직접 그린다 (macOS에서 기본 스크롤바가 숨겨지는 문제 때문).
- 트랙: 폭 6px, `--color-scroll-track`, radius 999px, 영역 오른쪽 4px 안쪽.
- 손잡이: `--color-scroll-thumb`, radius 999px, 높이는 보이는 비율만큼(최소 12%).
- 내용이 넘칠 때만 보인다. 휠로 스크롤하면 손잡이가 따라 움직이고, 트랙을 누르면 그 위치로 이동한다.

### 아이콘
- 선 아이콘만 쓴다 (lucide-react 권장), 선 굵기 1.8~2.
- 이모지는 쓰지 않는다.

---

## 7. 문구 톤

- 친근한 해요체: "값을 입력하세요", "직접 써 주세요", "골라 주세요"
- 개인정보 관련 안내는 정확하게: 실제로 외부로 보내지 않는 것만 "보내지 않아요"라고 쓴다.
- 확인이 필요한 이유를 짧게 알려 준다: "프로필에 학과와 학부가 모두 있어요. 이 양식에 맞는 쪽을 골라 주세요.", "저장된 계좌가 두 개예요. 이 양식에 맞는 쪽을 골라 주세요."

---

## 8. 하지 말 것

- 주 색상 외의 강조색(파랑, 초록 버튼 등)을 새로 쓰지 않는다.
- 카드마다 그림자를 넣지 않는다.
- 그라데이션 배경을 쓰지 않는다.
- 제목 앞에 이모지를 붙이지 않는다.
- 상태 색을 장식용으로 쓰지 않는다.

---

## 9. Tailwind를 쓰는 경우

```js
// tailwind.config.js
module.exports = {
  theme: {
    extend: {
      colors: {
        primary: { DEFAULT: '#635BFF', soft: '#EFEEFF', subtle: '#F7F6FF', text: '#4B44D6' },
        ink: { DEFAULT: '#0A2540', sub: '#596171', muted: '#425466' },
        canvas: '#F6F9FC',
        line: { DEFAULT: '#E3E8EE', strong: '#D5DBE3', dashed: '#8792A2' },
        auto: { DEFAULT: '#425466', bg: '#F0F3F7' },
        needs: { DEFAULT: '#9A5300', bg: '#FFF4E5' },
        manual: { DEFAULT: '#C4161C', bg: '#FDECEC' },
        done: { DEFAULT: '#0B7A4B', bg: '#E6F6EE' },
      },
      fontFamily: { sans: ['"Noto Sans KR"', 'system-ui', 'sans-serif'] },
      borderRadius: { md: '8px', lg: '10px' },
      boxShadow: { paper: '0 6px 20px rgba(50, 50, 93, 0.10)' },
    },
  },
};
```

---

## 10. 화면·컴포넌트 구조 (React)

화면은 두 개고, 주소가 다르다 (D-30).

| 주소 | 파일 | 화면 |
|---|---|---|
| `/` | `app/page.tsx` | `<MainScreen>` |
| `/work` | `app/work/page.tsx` | `<WorkScreen>` |

- 작업 상태(`WorkspaceProvider`)는 `app/layout.tsx`에 둔다. 그래서 `/` ↔ `/work`를 클라이언트 이동(`router.push`, 뒤로 가기·앞으로 가기)으로 오가도 올린 파일과 입력값이 유지된다. 새로고침하면 사라지고 프로필만 남는다.
- 메인 → 작업은 `router.push('/work')`로 방문 기록을 쌓는다. `router.replace`를 쓰지 않는다.
- `/work`에서 파일이 없으면 `router.replace('/')`.
- 작업 중 파일이 있고 모두 내려받은 것이 아니면 `beforeunload`로 떠나기 확인.
- 화면 폭 1280px 미만이거나 모바일 기기면 두 화면 대신 `<DesktopOnlyNotice>`를 그린다 (D-31).

```
<RootLayout>                           app/layout.tsx — WorkspaceProvider, DesktopOnlyNotice
<App>
├─ <MainScreen>                        메인 화면
│   ├─ <AppHeader variant="main" />
│   ├─ <Hero />
│   ├─ <UploadDropzone onFiles onDemo />   파일 선택 · 체험하기
│   ├─ <ResumeWorkButton />               작업 중 파일이 있을 때만
│   ├─ <PrivacyCards />
│   └─ <StepGuide />
├─ <WorkScreen>                        작업 화면 (3단)
│   ├─ <AppHeader variant="work">
│   │   ├─ <DemoBadge />                   체험 중일 때만
│   │   └─ <DownloadActions />             원본 양식으로 받기 · PDF로 받기
│   ├─ <FileSidebar>
│   │   ├─ <FileCard />*                   파일명 + 상태
│   │   └─ <AddFileButton />
│   ├─ <DocumentViewer>                    형식별 렌더러, 칸 강조·선택
│   │   ├─ <CellActionPopover />           "이 셀을 칸으로 추가" / "다시 칸으로"
│   │   ├─ <HwpxView />                    @rhwp/core
│   │   ├─ <DocxView />                    docx-preview
│   │   └─ <PdfView />                     pdfjs-dist
│   └─ <FieldPanel>
│       ├─ <FieldProgress />               확인할 칸 N개 · 전체 M개 + 진행률 막대
│       ├─ <AiErrorBanner />               AI 실패 안내 + 다시 시도
│       └─ <FieldCard />*                  접힘/펼침, "칸 아님" 버튼
│           ├─ <CandidateChips />          확인 필요: 후보 값 목록
│           ├─ <TextInput /> <DateInput /> <CheckInput />
│           ├─ <ImagePicker />             저장된 이미지 + 새 이미지 올리기
│           └─ <SaveToProfileToggle />
├─ <UploadWarningModal />
└─ <DownloadWarningModal />
```

**상태와 훅**

| 이름 | 역할 |
|---|---|
| `useWorkspace` (`useReducer` + Context) | 파일 목록, 파일별 칸(`FormField[]`), 선택한 파일·칸 |
| `useProfile` | `localStorage` 텍스트 프로필 읽기·쓰기. 체험 중이면 메모리 프로필 |
| `useImageStore` | `IndexedDB` 이미지 읽기·쓰기 |
| `useFieldPipeline` | 파일 하나에 대해 변환 → 구조 읽기 → 칸 추출 → 키 추천 실행 (ADR 003) |
| `useExport` | 원본 양식으로 받기 · PDF로 받기, 칸에 맞추기 |
| `useLeaveGuard` | 작업 중 `beforeunload` 떠나기 확인 |

**기존 컴포넌트 정리**: `LandingPage` → `MainScreen`, `Header` → `AppHeader`, `FieldListSection`·`FieldPanel` → `FieldPanel`로 합침, `UploadSection` → `UploadDropzone`, `HwpPreview` → `HwpxView`. `ProfileSection`·`ResultSection`은 없앤다 (D-10, D-14).
