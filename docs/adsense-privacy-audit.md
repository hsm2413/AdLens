# AdLens 개인정보·광고 준비 조사 및 운영자 체크리스트

> **현재 방침 (2026-11-26): AdSense를 도입하지 않고 기존 무료 서비스를 유지한다. 광고 심사·수익화·방문자 추적·CMP 도입을 중단한다.** 아래 B단계·연결·배치·도메인 심사 내용은 과거 기록이며 실행 계획이 아니다. 현재 잔존 코드, 안전한 정리 계획, 읽기 전용 설정 확인 및 5개 공개 필드 판단은 [후속 검토](no-ads-privacy-followup.md)를 따른다. 공개 가드와 광고 비활성 상태는 유지한다.

2026-11-27 기록 보완: 중단 전 대시보드에서 Hobby, Web Analytics 미활성화, Speed Insights의 조회 당시 Production 최근 7일 수집 데이터 없음, 팀·프로젝트 Model Training ON을 확인했다. Speed Insights의 별도 설정값·토큰/앱을 포함한 전체 접근권한·나머지 배포 설정은 미확인이다. Model Training ON은 localStorage 캠페인 전송을 의미하지 않는다. 아래 과거 조사와 구분되는 최신 확인 범위·근거·한계는 후속 검토의 Vercel 표를 참조한다. 설정 변경 없음.

조사일: 2026-11-19 / 글꼴·메일 운영 확인 갱신: 2026-11-20 (Asia/Seoul)
기준 main/Production: b79e440eb1c40626e21266864172cfbbed0587fc (v1.3.0)
개발 브랜치: feature/adsense-privacy. 이번 작업은 Preview 한정. 계정 가입, 심사 신청, 광고 송출, 요금제/도메인 변경 없음.

## 실제 데이터 흐름

| 항목 | 위치·목적 | 외부 전송 | 보유·삭제 | 관련 파일 |
|---|---|---|---|---|
| 광고비/노출/클릭/전환/매출, 입력 draft와 분석값 | localStorage adlens_campaign_data; 계산·다시 열기 | 앱 코드의 업로드 없음 | 자동 만료 없음; 사이트 데이터 삭제. 개별 캠페인 삭제와 별개 | src/App.tsx |
| 목표 ROAS, 마진율, 매체, 전환유형, 개선경로, 기준 수치 fingerprint | localStorage adlens_decision_settings_v2; 진단 설정 유지 | 업로드 없음 | 사이트 데이터 삭제 | src/App.tsx |
| 캠페인 수치/이름/메모/기간/매체/전환유형, UUID, 생성·수정 시각, 선택·비교 ID, 이전 데이터 가져오기 표시 | localStorage adlens_campaigns_v3 | 업로드 없음 | 캠페인 삭제 또는 사이트 데이터 삭제; 기존 분석·v1.2 데이터 별도 보존 | src/lib/campaign-store.ts, components/campaign-workspace.tsx |
| 광고 예산 계산기 입력 | React 메모리; 광고 예산 계산 | 없음 | 새로고침/종료 시 초기화; 별도 저장 키 없음 | src/App.tsx |
| JSON 가져오기 | 사용자가 선택한 파일을 file.text()로 읽고 검증, 확인 후 병합 | 서버 업로드 없음 | 복원 후 캠페인 저장소 보유; 원본 파일은 사용자가 관리 | components/campaign-workspace.tsx |
| CSV·JSON 다운로드 | Blob/object URL로 기기에 파일 생성 | 사용자 직접 전달 제외, 앱 전송 없음 | 다운로드 파일은 사용자가 삭제; object URL 해제 | App.tsx, lib/campaign-comparison.ts |
| 요약 복사 | 기기 클립보드 | 앱의 서버 전송 없음; OS/클립보드 동기화 설정 별개 | 이용자·운영체제 관리 | App.tsx, campaign-workspace.tsx |
| sessionStorage/앱 쿠키 | 활성 앱 경로에서 사용 없음 | 해당 없음 | 해당 없음 | 전체 실행 경로 검색 및 브라우저 검증 |
| 미사용 sidebar UI 쿠키 코드 | components/ui/sidebar.tsx에 sidebar_state 코드 존재하지만 실제 App에서 import/렌더하지 않음 | 현재 활성 기능으로 기재하지 않음 | 향후 사용 시 재검토 | components/ui/sidebar.tsx |
| 회원가입/로그인/서버 문의 양식 | 없음 | 앱의 문의 전송 없음 | 계정 DB 없음. 개인정보 문의는 아래 mailto 링크 이용 | App.tsx, main.tsx |
| 개인정보·서비스 문의 이메일 | crazy2413@naver.com; 권리행사·기능 오류/기술 문의 접수·회신. 회신 주소·내용·자발적 첨부·필요한 최소 확인정보 | 이용자가 실제 메일을 보내면 메일 서비스를 통해 전달; 앱 자동 전송/업로드 없음 | 처리에 필요한 범위에서 보유, 목적 달성 후 지체 없이 삭제. 적법한 보존 예외는 별도 검토. 업체 자체 기록과 구분 | src/pages/privacy.tsx, docs/inquiry-operations.md |
| 자체 호스팅 글꼴 (Noto Sans KR, Space Grotesk) | 공식 WOFF2를 같은 출처의 /fonts/에서 제공; 미사용 Inter 제거 | Google Fonts 요청 없음. Vercel 페이지·정적 파일 요청은 유지 | 글꼴 캐시는 브라우저 정책에 따름; Vercel 로그 보유기간은 미확정 | src/fonts.css, public/fonts/, index.html, src/index.css |
| Vercel 정적 호스팅/CDN/보안 | HTTP 접속 처리 | IP, URL, 요청 메타정보가 Vercel에 도달; 캠페인 API 없음 | 실제 로그 범위·접근·보유기간·국가·계약 미확인 | vercel.json, Vercel project |
| Analytics/추적 | Google Analytics, gtag, 앱 방문 추적 API 없음 | 브라우저 테스트에서 광고/GA 요청 없음 | Vercel 계정 설정 전체 보장 아님 | src/main.tsx, App.tsx, index.html |
| 개발 진단 WebSocket 래퍼 | DEV에서만 개발 연결 로그를 관찰; 광고 데이터 API 아님 | Vite 개발 HMR과 구분 | Production 경로 비활성 | src/App.tsx |
| 미사용 AdSense 준비 코드 (도입 중단) | 현재 off. 과거 확인 모드와 미호출 로더 코드만 잔존 | 현재 광고 요청 없음. 과거 활성화 가정은 아래 이력 참조 | 현재 처리로 광고 사업자 관계를 임의 기재하지 않음 | lib/publication.ts, lib/adsense.ts, vite.config.ts |

개인정보처리방침은 브라우저 데이터와 외부 요청을 구분한다. 모든 정보가 브라우저에만 머문다거나 모든 위탁·국외 이전이 없다고 주장하지 않는다. 이름·메모에 개인정보가 입력될 가능성을 고려해 입력하지 말도록 안내한다. JSON 백업 파일 자체가 기밀일 수 있으므로 사용자가 관리한다.

## A단계: 개인정보처리방침 정식 공개 (AdSense 비활성 유지)

config/publication.json은 공개 문구 설정이며 비밀정보 저장 장소가 아니다. 현재 status=draft, reviewed=false를 유지하며 확정된 운영자·책임자·이메일만 반영했다. 나머지 필드는 빈 값이다.
다음 사항을 실제 운영 자료로 확인하여 채우고 내용을 다시 검토해야 한다.

- 확인 완료(2026-11-19 사용자 확정): 서비스 AdLens, 개인 운영, 운영자 황성민, 개인정보 보호책임자 황성민(직책: 운영자), 문의 이메일 crazy2413@naver.com.
- 확인 완료(2026-11-20 사용자 확정): 문의용 네이버 계정 2단계 인증 설정 완료. 문의 메일 자동 전달 미사용, PC 다운로드 하지 않음, 별도 메일 백업 미사용. 계정에 운영자만 접근한다거나 메일 제공업체 내부 사본·모든 사본이 없다는 뜻으로 확대 해석하지 않는다.
- 추가 확정(2026-11-20): 권리행사 및 서비스 오류/기술 문의 접수 목적, 최소 처리 항목, 필요 범위 보유·목적 달성 후 지체 없는 삭제, 받은/보낸편지함·휴지통·실제 관리 사본 삭제 범위. 세부 운영 절차와 담당자 체크리스트는 [inquiry-operations.md](inquiry-operations.md)에 작성했다. 광고 대행/마케팅 상담/영업 별도 접수 기능 없음.
- 2단계 인증·자동 전달/PC 다운로드/별도 백업 미사용을 확인된 범위에서 초안과 내부 문서에 반영했다. 운영자 단독 접근·업체 내부 사본 부재·미확인 암호화/감사를 주장하지 않는다.
- 미확정: 목적별 법적 처리근거의 최종 적용, 외부 서비스 처리 관계/업체 자체 보유기간, 실제 예외 보존 근거. 운영 정책 승인과 법적 근거 확정을 구분한다. publication.json의 전체 공개 승인용 필드는 임의로 채우지 않으며 status=draft, reviewed=false 유지.
- Vercel Compliance 문의 접수 상태(사용자 제공): th_01M7VX0PAQ4E7GXX9NSD0CZDCF. 구체적 공식 답변 미수신. Hobby DPA/위탁·제3자 제공/로그 전체 기간/국가·수령자/국외 이전 근거는 미확정 유지. 네이버 메일 계약상 관계 및 자체 기록 보유기간도 미확정.
- 시행일: 정식 Production 반영일에 확정. 임시 날짜를 사용하지 않음.
- 처리 목적별 개인정보 해당 여부와 적법한 처리 근거(processingBasis).
- 실제 제3자 제공 관계/해당 없음을 확인한 범위(thirdPartyDisclosure).
- 수탁자·재수탁자 및 업무(processors), 실제 로그와 서비스별 보유·파기 기간(providerRetention).
- 국외 직접 수집/이전 여부, 법적 근거, 항목, 모든 해당 국가, 시기·방법, 수령자 법인·연락처, 목적·기간, 거부 절차·효과(internationalTransfers).
- 실제 시행 중인 안전조치(safetyMeasures); 구현하지 않은 암호화·접근통제 정책을 기재하지 않음.
- 계정 운영/문의가 추가되면 항목·보유기간·처리근거를 다시 조사.
- published/reviewed는 법률 준수 자동 인증이 아니다. 본문에 남은 초안 표현과 현재 호스팅·문의 메일 서비스의 처리 관계까지 실질 검토 후 별도 사용자 승인 필요. 자체 호스팅 전환으로 Google Fonts 외부 요청은 제거했지만 Vercel 관련 확인 의무가 없어지는 것은 아니다. 광고 도입은 중단했으므로 과거 B단계 검토를 현재 공개의 선행조건이나 시행 중인 처리로 반영하지 않는다.

### A단계 완료·승인 체크리스트

- [x] 운영자·보호책임자 성명/직책·문의 이메일을 사용자가 확정했다.
- [ ] 시행일과 나머지 현재 처리 현황(문의 메일 처리 포함)을 사용자가 확정한다.
- [ ] 확정된 문구를 config/publication.json 및 본문에 반영하고 초안 표현을 정리한다. 확인되지 않은 법적 관계나 보유기간을 임의로 채우지 않는다.
- [ ] ADSENSE_MODE=off를 유지한다. Publisher ID, AdSense 승인, CMP 준비는 A단계 공개의 선행조건이 아니다. 광고 확인 메타·seller 항목·광고 요청이 없어야 한다.
- [ ] VERCEL_ENV=production 빌드, /privacy 직접 접근·새로고침·푸터·모바일·기존 데이터 보존을 검증한다. 현재는 필수 정보 미확정으로 Production 빌드가 차단되는 상태다.
- [ ] 사용자가 개인정보처리방침 최종 문구와 main 병합·Production 배포를 별도로 승인한다. A단계 승인에는 광고 활성화, 심사 신청, 결제 또는 호스팅 변경 승인이 포함되지 않는다.
- [ ] 승인 후 Production에서 개인정보처리방침 접근 및 광고 비활성 상태를 확인한다. 이번 작업에서는 이 배포를 실행하지 않는다.

개인정보처리방침 공개 자체를 AdSense 수익화 승인과 묶지 않는다. A단계는 현재 서비스의 처리 사실을 정확히 공개하는 단계이며, Hobby에서의 상업적 이용 제한을 해제하거나 광고 수익화를 허용하는 절차가 아니다.

Vite 빌드는 VERCEL_ENV=production일 때 필수값이 없으면 실패한다. 로컬/Preview에서는 초안과 noindex를 표시한다.
Vercel 밖에서 Production 산출물을 만들 때도 VERCEL_ENV=production을 지정해야 한다. Preview 산출물을 Production으로 수동 승격하는 것은 이 빌드 검사를 우회하므로 금지하고, 승인 후 Production 환경에서 새로 빌드한다.

## 과거 B단계 검토 기록: Google AdSense 수익화 (현재 추진하지 않음)

2026-11-22 운영자 지시: 현재 광고를 게재하지 않는 방향으로 운영한다. 아래는 과거 준비 이력이며 실행 계획이나 개인정보처리방침 공개의 선행조건이 아니다. 광고 도입은 별도 요청·영향 검토·승인이 있어야 한다.

### B단계 입력·승인 체크리스트

- [ ] 사용자가 상업적 이용이 가능한 Vercel 플랜 또는 다른 호스팅을 선택하고 실제 이용 조건을 확인한다. 플랜 변경·결제·이전은 각각 별도 승인 후 수행한다. 현재 확인된 Hobby에서는 광고 수익화를 진행하지 않는다.
- [ ] 실제 AdSense 계정, Publisher ID, 계정에서 제공한 ads.txt 항목, 대상 사이트와 등록·승인 상태를 확인한다.
- [ ] 사이트 확인용 메타/ads.txt 반영 및 사이트 소유권 확인·심사 신청을 사용자가 별도로 승인한다. 검증용 코드를 게시하는 것과 광고 송출은 구분한다.
- [ ] 실제 적용 지역, 광고 제공업체 목록, 추가 데이터 항목·목적·보유기간·제3자 제공/위탁·국외 이전 관계를 확인하고 처리방침을 갱신한다. 호스팅 이전 시 현재 호스팅 고지도 다시 검토한다.
- [ ] 해당 지역에 필요한 Google 인증 CMP/TCF 및 동의·거부·철회 흐름을 설정하고 실제로 검증한다. 인증되지 않은 자체 팝업이나 단순 설정값으로 준수했다고 간주하지 않는다.
- [ ] Google의 사이트 승인을 확인한 뒤 광고 배치·제외 영역·모바일·기능 가림·중복 로딩·동의 처리와 기존 기능을 검증할 계획을 확정한다. 실제 광고 요청을 수반하는 검증도 사전 승인을 받는다.
- [ ] 사용자가 광고 활성화 변경과 Production 반영을 별도로 승인한다. 검증 결과를 보고하고, 승인되지 않은 광고를 임의로 송출하지 않는다.

### 연결 구현 단계

1. 기본 상태: ADSENSE_MODE=off. ID 없어도 기능 정상, 광고 스크립트 없음, ads.txt는 주석 한 줄만 반환.
2. 사이트 확인: 실제 계정에서 Publisher ID와 ads.txt 항목 확인. ADSENSE_MODE=verify, ADSENSE_PUBLISHER_ID=실제 ca-pub 값, ADSENSE_ADS_TXT_LINE=계정에서 제공한 정확한 DIRECT 항목.
   - Production에만 google-adsense-account 메타를 원본 HTML head에 생성. JS 실행에 의존하지 않음.
   - 계정 항목의 pub ID 일치 검증 후 ads.txt 생성. 현재 구조는 Google DIRECT 항목만 허용. 다른 관계는 별도 검토.
   - 개발/Preview에는 설정하더라도 계정 메타·seller ID가 생성되지 않음.
   - 실제 ID가 제공되지 않아 실제 계정 소유권 확인/심사 검증은 미실행. 단위 테스트 fixture는 산출물에 포함되지 않음.
3. 실제 광고: 이번 버전에서는 비활성. auto 등 모드 설정은 빌드에서 거절.
   - lib/adsense.ts는 향후 사용할 중복 방지 로더 인터페이스이며 앱에서 호출하지 않음.
   - 계정 승인, 상업 이용 허용 호스팅, 확정된 처리방침, Google 인증 CMP의 실제 어댑터와 동의/철회 흐름을 통합·검증한 뒤 별도 변경/승인 필요.
   - 단순 Publisher ID 입력, 자체 팝업, localStorage 동의 플래그 또는 certifiedCmpReady=true 선언만으로 CMP 요건 충족을 주장하지 않음.
   - Google Privacy & messaging에서 인증 CMP 메시지·언어·대상 지역·광고기술 제공업체·거부/동의 철회 진입점을 설정하고 시험.
   - EEA/영국/스위스의 Google 인증 CMP/TCF 요건 확인. 한국을 포함한 다른 지역의 적용 법령도 별도 확인. 비개인화 광고 선택만으로 모든 동의/공개 의무가 사라진다고 가정하지 않음.
   - 광고 로더 테스트는 가짜 DOM으로만 수행하며 실제 광고 요청을 전송하지 않음. 철회 후 이미 실행된 제3자 스크립트를 제거하는 것만으로 처리를 중단할 수 있다고 가정하지 않음.

## 과거 배치 및 UX 권고 (도입 중단, 실행 계획 아님)

Auto Ads를 우선 검토하되, 현재 모든 페이지에서 미실행.
최초 검토 후보는 공개 홈의 소개 본문 아래 여백. 실제 승인 여부와 콘텐츠 정책은 Google 심사에 따름.
입력 폼, KPI 카드, 목표/예산 계산 결과, 저장/복제/삭제/비교/다운로드 버튼, 주요 메뉴 및 개인정보처리방침은 제외 권고.
AdSense 관리 화면의 Page exclusions와 Excluded areas로 기능 페이지/영역을 제외하고 overlay/anchor/vignette/ad intents는 처음에는 끄는 방향으로 검토.
SPA에서는 이미 실행된 광고 스크립트가 경로 이동 후 남을 수 있으므로 단순 라우트 조건부 로딩으로 제외가 보장되지 않는다. 실제 Auto Ads 설정 및 SPA 이동 검증을 활성화 전에 수행.
광고 클릭 유도 금지. 360px에서 가로 넘침, 메뉴 가림, 버튼 근접·오클릭 여부를 광고가 실제 승인된 후 다시 검증.

## Vercel 요금제·도메인·계정 점검

프로젝트 ad-lens / team_G55qZtfOQLUyyWrZ2NvslrqB 확인. 기존 운영 URL 유지.
팀 crazy2413-4702의 실제 요금제는 **Hobby로 확인됨**. 확인 근거: 2026-11-19 사용자가 Vercel 연결 정보로 확인한 결과를 전달함. 앞선 도구 응답에서 요금제 필드가 누락되어 미확정으로 기록했던 내용을 이 확인 결과로 갱신함.
Vercel 공식 Hobby 정책 및 Fair Use Guidelines에 따라 Google AdSense를 포함한 광고 수익화 목적의 상업적 이용은 현재 Hobby에서 진행하지 않는다. AdSense 실제 활성화 전에 상업적 이용이 가능한 Vercel 플랜 또는 다른 호스팅 환경이 필요하다. 요금제 변경·유료 결제·호스팅 이전은 임의로 수행하지 않으며 별도 사용자 승인을 받아야 한다.

Google은 Public Suffix List에 포함된 플랫폼의 서브도메인을 사이트 범주로 안내하며 최신 목록에 vercel.app이 있다. 따라서 ad-lens-alpha.vercel.app은 해당 범주로 볼 근거가 있다. 커스텀 도메인을 무조건 필수라고 결론 내릴 수는 없다.
다만 Google의 최초 가입 URL 안내와 Sites 추가 UI는 조건/계정에 따라 다를 수 있고, 실제 AdSense 계정 등록 및 승인을 확인하지 못했다. 사이트 심사나 승인 가능성을 보장하지 않는다. 도메인 구매/변경 없음.
ID 미제공, 사이트 승인 미확인, CMP 미확인, 계약·국외 이전 자료 미제공은 사용자 답변으로 확인됨.

## SEO·크롤러

lang=ko, 확대 제한 제거, 실제 서비스 제목/설명/OG/locale, 적절한 Twitter summary로 Replit 임시 문구 교체.
기존 SPA 라우팅 유지; /privacy 직접 접근과 새로고침은 기존 fallback 사용.
robots.txt는 Allow: / 유지. Preview/개발 산출물은 noindex,nofollow로 초안 검색 노출 억제; 승인된 Production에는 해당 제한을 삽입하지 않음.
Preview의 Vercel 인증은 크롤러에 접근 제한이므로 AdSense 심사 URL로 쓰면 안 됨.
원본 HTML에 확인 메타가 생성되도록 준비했지만, SPA 본문은 JS 렌더링이므로 실제 Google 심사 크롤링은 계정 확인 단계에서 점검 필요.
ads.txt는 정적 asset으로 생성하고 Vercel에서 text/plain 명시 및 fallback보다 앞선 규칙 사용.

## 검증

### 문의 운영 정책 반영 재개 (2026-11-21)

중단 전 privacy.tsx, inquiry-operations.md, 본 조사 문서, browser-privacy.cjs의 4개 변경을 보존하여 재개했다. 원격 기준 e714e661aa3326a99fa3aad7afcef8340815cfe2 및 기존 Draft PR #5 확인.
이전 브라우저 실행은 사용량 제한으로 자동 승인 검토를 완료하지 못하여 실행되지 않았다. 명령 형식/보안상 위험 판정이 아니었다. 이번에는 정상 승인 절차를 거쳐 각 브라우저 테스트를 별도 명령으로 실행했으며 승인 검토를 우회하지 않았다.
자동 164개, TypeScript noEmit, Vite 최적화 빌드 통과. 로컬 정적 빌드의 개인정보 8그룹(문의 운영 정책 검증 추가), 기존 기능 24그룹, 커서 203사례, 글꼴/반응형 24화면 통과. localStorage 보존, mailto, Google Fonts/광고/GA 요청 부재 확인. 최신 Preview 및 GitHub Checks 결과는 PR 본문에 기록한다.
실제 메일 발송·삭제, OS 메일 앱 실행, 실제 모바일 기기/Safari/Firefox 테스트는 수행하지 않았다. draft/reviewed:false 및 미확정 설정 필드를 그대로 유지한다.

### 이전 구현 검증 기록

node tests/run.cjs: 기존 122 + 신규 37 = 159 통과.
node artifacts/adlens/node_modules/typescript/bin/tsc -p artifacts/adlens/tsconfig.json --noEmit: 통과.
node artifacts/adlens/node_modules/vite/bin/vite.js build --config artifacts/adlens/vite.config.ts: 로컬 Production 최적화 빌드 통과.
VERCEL_ENV=production 같은 빌드: 의도대로 draft 공개 차단(오류 메시지 확인). 실제 배포 수행 아님.
tests/browser-privacy.cjs: 7그룹 통과(직접접근/새로고침, 링크, 3개 화면폭, 7개 화면 footer, 데이터 보존, ads.txt/robots, 광고·추적 미실행).
tests/browser-smoke.cjs: 기존 24그룹 통과.
tests/browser-input-caret.cjs: 203사례 통과.
브라우저는 Chrome 격리 프로필 사용. 실제 개인정보/계정 토큰을 테스트 데이터로 쓰지 않음.
외부 링크 HTTP 확인: Google 파트너 데이터/Vercel/Fonts/개인정보 포털은 200. Google 광고 설정은 자동 요청에서 myaccount.google.com/not-supported로 이동(200)하므로 설정 조작 성공으로 간주하지 않음. optout.aboutads.info는 429 제한으로 실제 선택 해제 동작 미검증. 공식 안내 링크는 유지하며 로그인·지역·브라우저별 동작은 운영자 수동 확인 필요.
Vercel Preview 결과와 최신 커밋/CI는 PR 본문에 최종 기록. 실제 광고 송출·실제 CMP·실 ID 확인, Safari/Firefox·실제 모바일 키보드는 미검증.

## 근거 자료

- 개인정보보호위원회, 2026 개인정보 처리방침 작성지침(2026.4). 공식 PDF 185페이지를 다운로드하여 관련 작성 원칙/보유/위탁/국외 이전/행태정보/책임자/공개 부분 확인:
  https://www.privacy.go.kr/front/bbs/bbsView.do?bbsNo=BBSMSTR_000000000049&bbscttNo=20885
- 블로그는 조사 순서 참고에만 사용, 사실·법적 근거의 우선 출처 아님:
  https://hoft.tistory.com/entry/vibe-coding-privacy-policy-guide
- Google AdSense 필수 개인정보 고지:
  https://support.google.com/adsense/answer/1348695
- Google Publisher Privacy disclosures:
  https://support.google.com/publisherpolicies/answer/10437794
- 사이트 확인 방법(메타/ads.txt/스크립트)과 승인:
  https://support.google.com/adsense/answer/7584263
- Google 인증 CMP/TCF:
  https://support.google.com/adsense/answer/13554116
- 파트너 사이트 데이터:
  https://policies.google.com/technologies/partner-sites
- Auto Ads 설정/영역·페이지 제외:
  https://support.google.com/adsense/answer/9261307
- 광고 배치·오클릭 정책:
  https://support.google.com/adsense/answer/1346295
- 사이트 등록 범주:
  https://support.google.com/adsense/answer/12170421
  https://support.google.com/adsense/answer/2784438
  https://publicsuffix.org/list/public_suffix_list.dat
- Vercel Hobby:
  https://vercel.com/docs/plans/hobby
  https://vercel.com/docs/limits/fair-use-guidelines
- Vercel 개인정보:
  https://vercel.com/legal/privacy-notice
- Google Fonts:
  https://fonts.google.com/faq


## 2026-11-22 푸터 및 개인정보처리방침 UI

- 기존 공통 Layout의 footer 한 개를 재사용. 서비스명/브라우저 저장 안내는 왼쪽, 개인정보처리방침 및 문의 이메일은 오른쪽. 모바일에서 링크를 세로 배치하고 태블릿 이상은 여유에 따라 줄바꿈한다. 고정 버튼·팝업 없음.
- 이메일은 publication.contactEmail의 표준 mailto 링크만 사용하며 제목/본문 매개변수·클릭 핸들러·문의 API 없음. 기본 앱/선택창 여부는 사용자 환경에 따르며 실제 발송 테스트는 하지 않는다.
- 처리방침을 요청된 12개 항목과 목차로 재배치. 안전조치·권익침해 구제를 분리하고 상단에 서비스명과 미확정 시행일을 표시한다.
- 공개 문안의 AdSense·향후 광고·맞춤형 광고 쿠키·CMP 안내 제거. 현재 앱에 광고/방문자 추적 스크립트가 실행되지 않는다는 안내 유지.
- src/lib/adsense.ts는 앱 호출이 없는 준비용 코드로 그대로 보존. publication.ts/vite.config.ts의 off 기본값, Preview 식별자 차단, ads.txt 주석 출력, Production 초안 공개 차단을 변경하지 않는다. 삭제하면 해당 가드와 37개 publication 테스트까지 영향이 있으므로 이번 범위에서 정리하지 않는다.
- Vercel Hobby DPA/로그 기간/국가·수령자, AdLens–네이버 계약 관계/메일 본문·첨부 국외 처리/내부 사본 전체 삭제기간 및 목적별 법적 근거 미확정 유지.
- config/publication.json 변경 없음: draft, reviewed=false, 시행일 공란. 저장 키·데이터 스키마·KPI 계산식·캠페인 로직 변경 없음.
- 참고: https://hatzze.fun/ 의 하단 서비스/텍스트 링크 배치, https://hatzze.fun/privacy 의 목차와 항목 구분을 직접 확인했다. 금융·투자 문구와 해당 사이트의 추적/폼/외부 글꼴 처리는 복사하지 않았다.
- 검증 결과와 실행 제한은 docs/privacy-footer-validation.md에 기록한다.


## 2026-11-22 개인정보처리방침·푸터 UI 직접 구현 (Draft PR #5)

- 공통 Shell 푸터에 기존 개인정보처리방침 링크를 유지하고 `publication.contactEmail`의 `mailto:` 링크를 추가했다. PC에서는 우측 정렬, 모바일에서는 줄바꿈하며 고정형 버튼이나 외부 문의 API는 추가하지 않았다.
- 개인정보처리방침을 현재 서비스 기준 12개 항목으로 재배치하고 별도 안전성 확보 조치 및 권익침해 구제방법을 명시했다. 광고 게재를 추진하지 않으므로 향후 AdSense 광고·맞춤형 광고 쿠키·CMP 관련 안내를 현행 방침 초안에서 제거했다.
- 미확정 `publication.json` 값은 그대로 두고 draft/reviewed=false, Production 초안 공개 차단, 기존 AdSense off 가드, 서비스 데이터 저장 구조를 유지했다. Vercel Hobby 및 네이버 메일 외부 처리 관계·목적별 법적 근거·시행일은 추측하여 확정하지 않는다.
- 브라우저 개인정보 테스트에 12개 조항·8개 경로 공통 푸터 mailto·360/768/1280px 레이아웃 확인을 추가했다. 실제 메일 앱 실행이나 이메일 전송은 수행하지 않는다.
- Codex 로컬의 미커밋 작업 파일을 직접 취득할 수 없어, 사용자가 공유한 작업 로그와 원격 GitHub 최신 코드를 바탕으로 구현했다. 테스트 결과는 GitHub CI 및 Vercel Preview 확인 기준으로 별도 보고한다.

## 2026-11-25 문안 가독성 개선

12개 제목과 법정 절차·예외, 모든 미확정 항목을 유지하면서 데이터 흐름을 브라우저/이메일/Vercel로 구분했다. 동일한 미확정 안내 박스와 개발용 저장 키 표기만 정리했다. 구체적인 법적 보류사항은 위 조사 기록 그대로이며 해결된 것으로 처리하지 않는다. 참고 사이트, 항목별 보존 점검 및 전후 문장은 docs/privacy-readability-review.md 참조. publication.json과 푸터·앱 기능은 변경하지 않았다.

## 2026-11-25 Vercel 공식 문서 재검토

Privacy Notice/Terms/DPA/Runtime Logs와 2026 작성지침을 확인했다. 공개 DPA의 Enterprise·Pro 범위는 확인했지만 Hobby 적용 및 한국법상 역할·국외 이전·전체 기간은 미확정이다. 제3~5항에 확인된 데이터 흐름과 일반 기준을 반영했다. 날짜·근거·분류표·공개 전 조치는 docs/vercel-privacy-review.md 참조. 과거 기록의 미확정 항목은 이 구체화된 결과와 함께 읽으며, 해결된 것으로 간주하지 않는다.

## 2026-11-26 공개 준비 인계 검토

원격3373845의6개 커밋을 fast-forward로 보존했다. 7개 내부 검토 필드별 판단과 12항 점검은 docs/privacy-publication-readiness.md 참조. rightsProcedure에는 기존 이메일 이의제기 절차, safetyMeasures에는 이미 확정된 메일 보안 사실만 반영했다. 나머지5개 법적/외부 처리 필드·시행일은 미확정이며 draft/reviewed:false/Production 차단 유지. 추가 업체 문의·전화 상담은 하지 않고 그 자체를 필수 조건으로 두지 않는다.

## 2026-11-27 승인 후 갱신

팀 학습 OFF는 운영자 직접 확인, 프로젝트 토글은 미표시. 과거 ON 관찰은 이력이다. 정당한 이익 평가안 채택과 광고 잔존 코드 제거를 승인받아 구현했다. 상세 사실 구분·공식 근거·구현·테스트 변경은 [후속 검토](no-ads-privacy-followup.md), 조건부 처리근거 후보는 [평가 문서](inquiry-legitimate-interest-assessment.md) 참조. 공개 필드·draft 가드는 유지한다.
