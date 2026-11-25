# 개인정보처리방침·문의 푸터 검증 (2026-11-22)

## 변경 범위

- App.tsx: 기존 공통 footer를 서비스 정보 / 우측 링크 두 영역으로 정리. 8개 경로에서 동일 컴포넌트 사용. 360px에서는 우측 세로 배치, 768px에서는 줄바꿈 가능한 우측 링크, 1280px에서는 서비스 정보 오른쪽 배치.
- privacy.tsx: 기존 문안 보존·재배치, 12개 항목과 목차, 상단 시행일 미확정 표시, 안전조치·권익침해 구제 분리, 네이버 공식 안내 추가. 현재 사용하지 않는 광고/CMP 및 향후 활성화 안내 제거.
- browser-privacy.cjs: 12개 제목/목차, 24개 경로·뷰포트 조합의 단일 footer·우측 정렬·Tab 포커스·메일 href·privacy 이동, 기존 정책·저장 보존·네트워크 검사.
- adsense-privacy-audit.md: 현재 광고 미운영 방침, 변경 범위와 기존 광고 준비 코드 보존 이유 기록.

## 로컬 실행 결과

- `node tests/run.cjs`: 164개 통과.
- 앱 폴더에서 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`: 통과.
- 앱 폴더에서 `VERCEL_ENV=preview ADSENSE_MODE=off node node_modules/vite/bin/vite.js build --config vite.config.ts`: 최적화 빌드 통과. 이는 Vite production-mode 최적화이며 운영 환경 배포를 뜻하지 않는다.
- Chrome / 최적화 정적 산출물, ADLENS_TEST_URL=http://127.0.0.1:5175:
  - browser-privacy.cjs: 9그룹 통과 (8경로 × 3너비 footer 검증 포함).
  - browser-smoke.cjs: 24그룹 통과 (KPI/진단/예산/캠페인 CRUD/비교/CSV/JSON/선택 상태/저장 예외).
  - browser-input-caret.cjs: 203사례 통과.
  - browser-fonts.cjs: 24화면 통과, 자체 글꼴 실제 렌더링·외부 Fonts/광고/추적 요청 없음·localStorage 보존.
- 브라우저 스크린샷에서 PC/모바일 footer와 키보드 focus ring 확인.
- pnpm 래퍼 실행은 샌드박스 symlink EPERM으로 실패하여 설치된 동일 tsc/Vite 실행 파일로 실행했다. 로컬 서버 바인딩 EACCES는 정상 권한 검토 후 실행했다.
- smoke/caret 최초 실행은 기본 포트5173 접속 거부로 실패했다. 실행 중인 Preview 포트5175를 환경변수로 지정한 뒤 통과. 앱 수정 또는 테스트 재시도 확대로 숨기지 않음.

## 보존 및 한계

- publication.json/계산식/숫자 입력/저장 스키마/광고 실행 코드 변경 없음. draft/reviewed:false/시행일 공란 유지. Production 초안 차단은 기존 단위 테스트에서 검증.
- 메일 주소는 `mailto:crazy2413@naver.com`, 제목/본문 매개변수와 클릭 핸들러 없음. 앱 선택 UI·외부 메일 앱 실제 실행과 메일 전송은 수행하지 않음. OS별 동작 보장 없음.
- 실제 모바일 기기·Safari·Firefox는 미검증. 브라우저 검사는 격리 Chrome의 뷰포트 기반이다.
- 미확정 법적 근거·계약·국외 처리·업체 로그 및 백업 기간은 확정하지 않음. 외부 기관 링크는 안내용이며 해당 기관의 서비스 가용성을 앱 테스트가 보장하지 않음.
- main 병합·Production 배포·Release·광고 활성화·요금제 변경 없음.
- 최종 Preview/CI 결과는 Draft PR #5에 최신 커밋과 함께 기록한다.

## 2026-11-25 중단 작업 재개 및 최종 로컬 검증

- 미커밋 수정 4개와 신규 검증 문서 1개를 그대로 보존하고 재작성하지 않았다.
- 원격에는 c8782aefa707b2d6f6b30c29ac7f9350396579f6까지 같은 작업의 5개 커밋이 추가되어 있었다. 로컬 내용을 먼저 4fddca2로 보존한 뒤 개발 브랜치끼리 병합했다. 원격의 footer 테스트 식별자, localStorage 비암호화/JSON 검증 설명, 권익침해 기관 안내와 문서 이력을 유지하고 로컬의 접근성/반응형 검사와 통합했다. main 병합이 아니다.
- 통합 후 자동164개, TypeScript noEmit, Vite 최적화 빌드 재통과.
- 기존5175 서버를 변경하지 않고5176 포트에서 통합 산출물 검증: privacy9그룹, smoke24그룹, caret203사례, fonts24화면 모두 통과. 브라우저 오류 및 외부 Fonts/광고/추적 요청 없음.
- 기존 publication.json과 사용자 데이터 처리 로직 변경 없음. Preview 검증과 CI 결과는 PR #5에 기록한다.
