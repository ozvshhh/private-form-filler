# 예시: Gherkin 스타일 시나리오 (Playwright + Cucumber 조합 시 사용)
# 현재는 Playwright 일반 테스트로 작성, 추후 Cucumber 연동 가능

Feature: 양식 올리기 → 채우기 → 내려받기

  Scenario: 예시 양식으로 전체 흐름 체험
    Given 시크릿 창에서 서비스를 연다
    When 예시 양식 파일(출장신청서.hwpx)을 올린다
    Then 빈 칸 이름 목록이 표시된다
    When AI가 연결 추천을 수행한다
    Then 규칙에 매칭된 칸은 채워지고, AI 추천 칸은 suggestedProfileKey와 confidence가 표시된다
    When 사용자가 AI 추천 중 일부를 확인하고 확정한다
    And 저장된 프로필 이미지(통장사본)를 첨부 칸에 선택한다
    When 결과 검토를 마치고 내려받기를 진행한다
    Then 텍스트가 채워지고 이미지가 첨부된 파일이 다운로드된다

  Scenario: AI 호출 실패 시 규칙만으로 처리
    Given AI 호출이 실패한 상태
    When 양식을 올리고 연결을 수행한다
    Then "AI 보조 없이 규칙만으로 채워졌습니다" 안내가 표시된다
    And 규칙 연결 칸만 채워진 결과를 확인할 수 있다
    When 다시 AI 호출을 시도한다
    Then AI 응답이 성공하면 추천 결과가 표시된다
