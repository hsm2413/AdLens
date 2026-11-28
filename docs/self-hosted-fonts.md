# 자체 호스팅 글꼴 조사 및 검증 (2026-11-20)

## 사용 현황과 출처

- Noto Sans KR: 본문 `--app-font-sans`, 기존 normal 400/500/600/700/800 유지.
- Space Grotesk: `--app-font-mono`, `.display-font`/숫자 표시, 기존 normal 400/500/600/700 유지. 800/900 등 범위 밖 CSS 요청은 기존 브라우저의 글꼴 매칭·합성 동작을 그대로 둔다.
- Inter: index.html에 외부 CSS만 있었고 활성 font-family 선언 및 24개 화면의 computed style에서 사용되지 않음. 파일을 추가하지 않고 외부 link/preconnect 제거.
- 공식 Google Fonts CSS API의 기존 family/weight/display 요청을 그대로 사용. `scripts/vendor-fonts.mjs`는 명시적인 갱신 작업용이며 build/runtime에서는 실행되지 않는다.
- 원본 URL, 다운로드 시각, 파일별 SHA-256, 크기, 라이선스 출처는 `artifacts/adlens/public/fonts/manifest.json`에 기록.
- 공식 배포 WOFF2 파일은 수정·재서브셋하지 않았다. CSS URL을 같은 출처 `/fonts/`로 변경하고, 같은 가변 WOFF2를 참조하는 중복 굵기 선언은 범위 선언으로 합쳤다(Noto 400–800, Space 400–700). 원래 unicode-range와 font-display:swap 유지.

## 라이선스

두 글꼴 모두 SIL Open Font License 1.1. 원문과 저작권 고지는 배포 파일에 함께 보존한다.

- Noto Sans KR: https://github.com/google/fonts/blob/main/ofl/notosanskr/OFL.txt → `/fonts/notosanskr-OFL.txt` (Adobe, Reserved Font Name Source 포함).
- Space Grotesk: https://github.com/google/fonts/blob/main/ofl/spacegrotesk/OFL.txt → `/fonts/spacegrotesk-OFL.txt` (Space Grotesk Project Authors).
- 배포 파일과 라이선스 해시를 자동 검사한다. 폰트 단독 판매나 라이선스 변경 없음.

## 용량 및 한글 범위

중복 URL은 한 번만 저장: Noto 124개 + Space Grotesk 3개 = 127개 WOFF2, 총 3,555,680 bytes.
전체 글꼴을 preload하지 않는다. unicode-range에 따라 현재 표시 문자열에 필요한 조각만 다운로드하며, 동일 조각은 여러 굵기 선언에서 재사용한다.
중복 CSS 선언 병합으로 전체 앱 CSS의 gzip 크기는 초기 단순 복사 빌드 143.78KB에서 43.94KB로 감소했다. 3.56MB는 저장소의 전체 글꼴 용량이며 최초 페이지 전송량이라는 뜻이 아니다.
고정된 UI 글자만 남기는 text 서브셋은 사용하지 않는다. 이용자가 입력하는 캠페인 이름·메모의 드문 한글도 표시해야 하기 때문이다.
한국어가 없는 Space Grotesk 뒤의 기존 fallback, 기존 크기·줄 높이·font-family는 변경하지 않았다.

## 검증

- `node tests/run.cjs`: 기존 159개 + 신규 글꼴 5개 검사. 파일 해시/라이선스/외부 URL 제거/5개 굵기별 한글 unicode-range/초안 설정 유지.
- `python tests/font-glyphs.py`: 임시 환경의 fontTools + brotli로 실제 WOFF2 cmap 검사. 완성형 한글 11,172자 및 한글·영문·숫자 표본 포함 확인. Python 패키지는 앱 의존성에 추가하지 않음.
- `tests/browser-fonts.cjs`: 격리 Chrome, 8개 경로 × 360/768/1280px = 24개 화면. CDP 실제 렌더링 글꼴 확인, Google Fonts·광고 요청 없음, localStorage 보존, 화면 넘침 확인.
- 변경 전 24개 화면의 metrics/스크린샷 확보. 문구가 바뀐 privacy 3개를 제외한 21개 화면에서 주요 제목·버튼·입력란·메뉴의 글꼴/크기/줄 높이 동일, 위치·크기 차이 1px 미만.
- 초기 비교 스크립트는 진단 첫 방문 시 정상 생성되는 기본 localStorage 설정을 변경으로 오인했다. 진단 초기화를 스냅샷 전에 수행하도록 테스트만 수정했고, 이후 저장 보존 검사는 통과했다. 앱 저장 로직 변경 없음.
- 반복 명령: `ADLENS_FONT_BASELINE=1`로 변경 전 캡처, 동일 ADLENS_QA_DIR에서 `ADLENS_COMPARE_BASELINE=1`로 비교. 기본 모드는 기준 파일 없이 현재 글꼴/네트워크/반응형 검증.
- Preview 결과 및 최종 CI는 기존 Draft PR #5에 기록. 실제 이메일 전송·OS 메일 앱 실행·Production 배포는 수행하지 않는다.
- 최종 로컬 검증: 자동 164개, TypeScript noEmit, Vite 최적화 빌드 통과. 정적 빌드에서 개인정보 7그룹, 기존 기능 회귀 24그룹, 커서 203사례 통과. 최적화 후 글꼴 24개 화면 및 21개 기존 화면 배치 비교 재통과.

## 개인정보 범위

Google 글꼴 요청 제거를 확인한 뒤 개인정보 초안의 현재형 고지를 수정했다. Vercel 호스팅/접속정보 고지는 유지한다.
메일 2단계 인증은 사용자 확인 사실로만 반영. 자동 전달·PC 다운로드·별도 백업 미사용은 내부 운영 조사에 기록했다. 단독 계정 접근이나 제공업체 내부 사본 부재를 주장하지 않는다.
문의 목적·근거·보유기간·권리행사 절차·위탁/국외 이전·시행일은 여전히 미확정. publication.json은 수정하지 않았고 draft/reviewed:false, 광고 off 유지.
