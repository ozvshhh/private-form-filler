# ADR 002: 기술 스택

- **작성일**: 2026-11-30
- **상태**: 확정 (단, "검증 필요" 표시 항목은 구현 전 검증)
- **관련**: ADR 001 (AI 프록시), ADR 003 (칸 추출·키 추천·채우기 방식), ADR 004 (배포)

## 1. 요약

| 영역 | 선택 | 비고 |
|------|------|------|
| 프레임워크 | Next.js (App Router) + React | 화면 2개(메인·작업)를 컴포넌트로 구성. 구조는 DESIGN.md 10장 |
| AI 프록시 | Next.js API Route | ADR 001 |
| 칸 추출 AI | Upstage Solar LLM (Chat Completions) | 모델명은 환경 변수 `UPSTAGE_EXTRACT_MODEL`. 기본값은 Solar Pro 계열로, 구현 시 콘솔에서 현재 모델명 확인 (**검증 필요**) |
| 임베딩 | Upstage Embeddings | 칸 이름은 query 모델, 프로필 키는 passage 모델. 현재 이름은 `solar-embedding-2-query` / `solar-embedding-2-passage`로 알려져 있음 (**검증 필요**) |
| HWP → HWPX | `hwp-convert` (서버) | 빈 HWP만. 검증 완료 (아래 2장) |
| HWP/HWPX 읽기·채우기·렌더링 | `@rhwp/core` (브라우저, WASM) | 표·셀 구조 읽기, 셀에 글자·그림 넣기, HWPX 저장, 쪽별 SVG 렌더링 API가 있음. 채우기·저장 품질 **검증 필요** |
| DOCX 읽기·채우기 | `jszip` + XML 직접 수정 | 원본 서식 유지를 위해 `word/document.xml`의 셀만 고친다 |
| DOCX 미리보기 | `docx-preview` (예정) | 문서 보기용 |
| DOCX → PDF | LibreOffice headless (서버) | **빈 DOCX만.** 한글 글꼴(맑은 고딕, 바탕 등과 모양이 비슷한 글꼴)을 서버 이미지에 설치해야 한다 (**검증 필요**) |
| PDF 읽기 | `pdfjs-dist` | 텍스트 + 좌표, 입력 필드(AcroForm) 읽기 |
| PDF 채우기 | `pdf-lib` | AcroForm 채우기 또는 좌표에 글자·이미지 그리기 |
| PDF로 받기 | ADR 003 4장 | 형식마다 방식이 다르다 |
| 텍스트 프로필 | `localStorage` | 키, 값 목록, 키 임베딩 캐시 |
| 이미지 프로필 | `IndexedDB` | 이미지는 `localStorage` 용량(약 5MB)을 쉽게 넘으므로 분리 |
| 아이콘 | `lucide-react` | DESIGN.md |
| 배포 | AWS Lightsail 인스턴스 (2GB 이상) + Docker Compose (`app` + `caddy`) | 저장소 `Dockerfile`에 LibreOffice·한글 글꼴 추가. HTTPS는 Caddy. 자세한 내용은 ADR 004 |

**쓰지 않기로 한 것**
- `mammoth`: DOCX를 읽으면서 서식이 사라져 "서식 유지 채우기"에 맞지 않는다. 쓰고 있다면 걷어 낸다.
- `docx` (npm): 새 문서를 만드는 도구라 원본 양식을 유지할 수 없다.

## 2. HWP → HWPX 변환 검증 결과

- 예시 HWP(`04_신분증통장사본.hwp`, 11.3MB) → HWPX 변환 성공(11.1MB), 텍스트·Markdown 정상 추출.
- 예시 HWPX 5개(출장신청서, 프로그램지원신청서, 결과보고서, 영수증증빙, 개인정보동의서) 정상 파싱.
- 주의: 복잡한 서식(표, 이미지, 글꼴)은 파일마다 변환 품질이 다를 수 있다.

## 3. 프로필 데이터 모델

```typescript
// localStorage: "pff.profile.v1"
interface ProfileItem {
  key: string;               // 예: "이름", "학번", "계좌", "통장사본"
  type: "text" | "image";
  values: ProfileValue[];    // 여러 개 가능 (예: 계좌 2개)
  updatedAt: string;         // ISO 날짜
}

interface ProfileValue {
  id: string;
  text?: string;             // type === "text"
  imageId?: string;          // type === "image" → IndexedDB "pff-images" 저장소의 키
  label?: string;            // 목록에서 구분용 (예: "한빛은행 통장"). 사용자가 입력
}

// localStorage: "pff.keyEmbeddings.v1" — 키 이름의 임베딩 캐시 (값은 넣지 않음)
type KeyEmbeddingCache = Record<string /* key */, { model: string; vector: number[] }>;
```

- 서버·AI로 갈 수 있는 것은 `key`와 `type`뿐이다.

## 4. 칸 데이터 모델

```typescript
type FieldValueType = "text" | "image" | "check" | "date";
type FieldStatus = "auto" | "needs" | "manual" | "done";
//                 자동 채움 | 확인 필요 | 직접 입력 필요 | 완료

interface FormField {
  id: string;
  fileId: string;
  name: string;              // 칸 이름
  valueType: FieldValueType;
  target: FieldTarget;       // 원본 양식에서 값을 넣을 자리 (ADR 003)
  status: FieldStatus;
  candidates: Candidate[];   // 확인 필요일 때 목록에 띄울 후보
  value?: { text?: string; imageId?: string; checked?: boolean; date?: string };
  saveToProfile: boolean;    // "내 정보에 저장" 체크
}

interface Candidate {
  key: string;
  similarity: number;        // 코사인 유사도
  valueId: string;
}
```
