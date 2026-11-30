# docs 안내

| 문서 | 역할 | 우선순위 |
|---|---|---|
| `SRS/requirements.md` | **기준 문서.** 무엇을 만드는가 | 1 (충돌 시 이 문서를 따른다) |
| `decisions.md` | 기획 결정 기록 (날짜·근거) | 2 |
| `adr/` | 기술 결정 (001 AI 프록시, 002 기술 스택, 003 칸 추출·키 추천·채우기, 004 배포) | 2 |
| `user-stories.md` | 스토리와 인수조건 (테스트 기준) | 3 |
| `user-flow/user-flow.md` | 흐름과 분기 | 3 |
| `design/DESIGN.md` | 디자인 시스템 + React 컴포넌트 구조 | 3 |
| `terminology.md` | 용어사전 | 모든 문서가 따른다 |
| `demo-scenario.md` | 체험하기 시나리오, 데이터셋, 평가 지표 | 3 |
| `open-questions.md` | 아직 정하지 않은 것 | — |
| `implementation-status.md` | 현재 코드와 기획의 차이 (작업 목록) | 기획 문서 아님 |
| `archive/` | 지난 문서. 참고용 | — |

**고치는 순서**: 결정이 바뀌면 `decisions.md` → `SRS` → 나머지 문서 순으로 고친다. 새 용어는 `terminology.md`에 먼저 넣는다.
