# 광고 미도입 전환 및 개인정보 공개 준비 후속 검토

> 최신 상태: 아래 2026-11-27 운영자 결정 및 구현 갱신을 우선 참조한다. 팀 학습 OFF는 운영자 확인 사실이며 이전 ON 관찰과 광고 제거 전 목록은 과거 이력이다.

최초 검토일: 2026-11-26 / 중단 전 확인 결과 기록: 2026-11-27. 기준: feature/adsense-privacy, 153eca48ef2fbbe0e2772b91bffdcacf6a238b92, Draft PR #5.

## 이번 결정과 보존 범위

운영자 결정: 기존 무료 서비스를 유지하고 AdSense·광고 심사·수익화·방문자 추적·CMP 도입을 중단한다. 과거 광고 준비 문서는 이력이며 실행 계획이 아니다. 광고 미도입은 개인정보 처리근거 또는 외부 서비스 관계가 자동 확정된다는 의미가 아니다.

최초 작업 시작 시 로컬 변경 없음, HEAD와 원격 fetch 결과가 기준 커밋과 일치함을 확인했다. 이후 작성한 문서 3개와 검증 기록을 보존했다. 2026-11-27 재개 시 원격 fetch 결과도 같은 커밋으로 충돌 없음. 문서만 수정하며 publication.json의 draft, reviewed:false, effectiveDate 공란과 5개 미확정 필드를 보존한다. ADSENSE_MODE=off 기본값 및 Production 공개 가드를 유지한다. 최초에는 Commit·Push 전 보고했고, 이번에는 사용자가 승인한 문서 Commit·Push 및 자동 Preview 상태 확인까지만 진행한다.

기존 법령·운영 검토는 [공개 준비](privacy-publication-readiness.md), [Vercel 검토](vercel-privacy-review.md), [문의 절차](inquiry-operations.md)를 그대로 활용한다.

## 광고 잔존 코드와 의존성

| 위치 | 현재 역할 / 실행 여부 | 안전한 정리 시 주의 |
|---|---|---|
| artifacts/adlens/.env.example | ADSENSE_MODE=off, Publisher ID·seller 항목 공란. 과거 설정 안내 주석 잔존 | off는 유지. 실제 비밀값 또는 가짜 계정으로 채우지 않음 |
| artifacts/adlens/src/lib/adsense.ts | 조건부 중복 방지 로더. 앱에서 import/호출하지 않음. 테스트에서 가짜 DOM으로 호출 | 향후 삭제 후보. 현재 파일 존재와 실제 Google 요청을 구분 |
| artifacts/adlens/src/lib/publication.ts | 개인정보 공개 검증과 광고 설정 검증·확인 메타·ads.txt 생성 함수가 함께 존재 | 광고 함수 제거 시 publicationErrors/assertPublication의 공개 차단을 유지 |
| artifacts/adlens/vite.config.ts | 공개 가드·초안 noindex·과거 verify 메타·ads.txt 출력이 한 플러그인에 결합 | 플러그인 통째 삭제 금지. Production 차단 및 Preview noindex 분리 보존 |
| artifacts/adlens/vercel.json | ads.txt 자체 경로와 text/plain 응답, SPA 라우팅 | ads.txt 제거 여부는 별도 결정. SPA fallback으로 HTML이 반환되지 않도록 검증 |
| 생성된 /ads.txt | off에서는 판매자 없이 광고 비활성 주석만 출력 | 실제 pub 항목 없음. 현재 경로 및 테스트 유지 |
| index.html / 실제 앱 컴포넌트 | 정적 AdSense 계정 메타·광고 UI·CMP 컴포넌트 없음. 앱 경로에서 광고 로더 미사용 | 분석 서비스의 '광고' 용어와 방문자 추적 기능을 혼동해 삭제하지 않음 |
| tests/privacy-adsense.test.cjs | 비활성·공개 가드·과거 verify/로더 mock 검사 함께 존재 | 가드/비활성 검사 유지. 광고 구현 삭제와 의존 테스트 정리를 함께 수행 |
| tests/browser-privacy.cjs, browser-fonts.cjs, fonts.test.cjs | 광고·추적·외부 Fonts 요청 부재, off, ads.txt, noindex 검사 | 방어적 검사 유지. 테스트용 ID는 실계정·공개 산출물 아님 |
| docs/adsense-privacy-audit.md 및 기존 기록 | 과거 심사·CMP·배치·호스팅 업그레이드 검토 | 현재 미도입 결정을 앞에 표시하고 과거 기록 보존 |

Google Analytics/gtag/방문자 추적 SDK의 활성 앱 경로는 발견하지 않았다. 미사용 sidebar의 쿠키 유틸리티는 광고와 별개이며 현재 앱에 연결되지 않는다. 자체 호스팅 글꼴과 캠페인 localStorage는 변경하지 않는다.

정리 제안(이번에는 미실행): ① 호출·테스트 관계 고정 → ② 미사용 광고 로더와 미래 지향 주석 정리 → ③ 광고 verify 분기를 공개 가드에서 분리한 뒤 제거 검토 → ④ ads.txt 주석 응답 유지/404 정책 결정 및 관련 라우팅·검사 동시 정리 → ⑤ off·Production 차단·noindex·네트워크 부재·기존 기능 재검증. 대규모 삭제나 가드 완화로 처리하지 않는다. ID 하나를 입력해 광고를 켜는 운영 절차는 더 이상 추진하지 않는다.

## Vercel 읽기 전용 확인

프로젝트 ad-lens / 팀 crazy2413-4702. 아래는 중단 전 연결 도구·대시보드에서 읽기 전용으로 확인한 결과다. 2026-11-27 문서 반영 단계에서는 추가 대시보드 조사·Computer Use·법률 조사를 하지 않았다.

| 항목 | 확인 사실 | 한계 / 미확인 |
|---|---|---|
| 요금제 | 팀 대시보드의 Hobby 배지 직접 확인 | API get_team/list_teams에 플랜 필드가 없었던 한계를 UI 확인으로 보완 |
| Web Analytics | 프로젝트 Analytics의 Enable 버튼과 데모 데이터 안내로 미활성화 확인. 기존 앱 검사에서도 관련 요청 없음 | 데모는 실제 방문자 수집 데이터가 아님. 일반 CDN·보안 접속 처리까지 없다는 뜻은 아님 |
| Speed Insights | 설치·배포 안내 및 No events collected 확인. 조회 당시 Production / 최근 7일 수집 데이터 없음 | 별도 활성화 설정값은 미확인. 조회 기간 밖·다른 환경까지 수집이 전혀 없었다고 확장하지 않음 |
| 외부 로그 | 프로젝트 list_drains 결과 0개 | Vercel 내부 CDN·보안·백업 기록 부재를 뜻하지 않음. 다른 연동 전체 미확인 |
| AI Model Training | 팀 General의 Improve models with my data 및 프로젝트 General의 Improve models with this project's data 모두 켜짐을 화면에서 확인 | 코드·채팅 데이터의 학습 사용·공유 가능성에 관한 설정. 실제 학습 이력·공유 항목·수령자는 확인하지 않음. 토글 변경 없음 |
| 직접 팀 구성원 | API confirmed OWNER 1명 및 Members 화면의 Owner 1명 확인 | 운영자 단독 접근의 완전한 증거가 아님. 토큰·앱 권한·서비스 제공업체 접근·기기 공유까지 포함한 전체 접근권한 미확인 |
| Access Groups / Project Members | Access Groups는 Enterprise 업그레이드 안내, Project Members 역할 할당은 플랜 제한 표시 | API access-groups는 403. CLI 실행 파일 없음. 목록 전체가 0개라는 결론 대신 이용 제한으로 기록. 대기 초대 화면도 플랜 제한이라 전체 초대 상태 미확정 |
| 추가 연동 범위 | 이전 API에서 팀 integration configurations 빈 목록, 프로젝트 connector connections 빈 목록, custom environments 빈 목록 | OAuth 앱·개인 토큰·모든 공유 링크 권한을 포괄하는 조회는 아님 |
| 프로젝트 환경변수 | filter_project_envs(decrypt:false) 결과 0개, hiddenProductionEnvCount 0 | 팀 공유 설정·다른 연동 전체를 보장하지 않음. 코드 기본 off 유지 |
| 배포·보호 | framework vite, Node 26.x, 최신 배포 READY, target:null(Preview). SSO all_except_custom_domains, passwordProtection false, trustedIps false | 이 상태만으로 인증 토큰 등 모든 접근통제를 점검한 것은 아님 |
| 기존 Production | 대시보드에서 main / b79e440eb1c40626e21266864172cfbbed0587fc / Ready 확인 | 기존 배포 확인이며 재배포·승격·롤백하지 않음 |
| Vercel Toolbar | 프로젝트 Pre-Production/Production은 팀 설정 상속. 팀 양쪽 기본값 Default(on), 프로젝트 override 허용 Enabled 확인 | 일반 방문자 전체에게 항상 표시된다는 뜻은 아님. 화면에는 Production 사용에 확장 또는 도메인별 활성화가 필요하다고 안내 |
| URL | ad-lens-alpha.vercel.app 및 기존 alias 유지 | Production 재배포·설정 변경 없음 |
| 빌드·라우팅 | 저장소 Vite 공개 가드, Vercel SPA fallback 및 ads.txt header 확인 | 대시보드의 Git·빌드 override 전체는 제한된 API 응답으로 확인 불가 |

조사 이력: 최초에는 최소화된 창으로 조회 실패했으나 재개 후 위 항목을 확인했다. 마지막 빌드 설정 조회는 Computer Use가 현재 URL을 충분히 신뢰할 수 없다는 이유로 중단했다. 따라서 나머지 Git·빌드 override·전체 접근권한·배포 설정은 미확인으로 유지한다. 외부 문의·계정 가입·설정 저장·개인정보 제출은 하지 않았다.

확인 화면: 팀 [General](https://vercel.com/crazy2413-4702/~/settings/general), [Members](https://vercel.com/crazy2413-4702/~/settings/members), [Access Groups](https://vercel.com/crazy2413-4702/~/settings/access-groups), 프로젝트 [General](https://vercel.com/crazy2413-4702/ad-lens/settings), [Analytics](https://vercel.com/crazy2413-4702/ad-lens/analytics), [Speed Insights](https://vercel.com/crazy2413-4702/ad-lens/speed-insights), [Project Members](https://vercel.com/crazy2413-4702/ad-lens/settings/project-members), [Overview](https://vercel.com/crazy2413-4702/ad-lens). 계정 접근이 필요한 당시 확인 근거이며 이번에 재조회한 것은 아니다.

**AI Model Training 활성화는 이용자의 localStorage 캠페인 데이터 전송을 의미하지 않는다.** 앱의 캠페인 업로드 경로 부재와 별도로 Vercel에 제공하는 코드·채팅 데이터 범위 및 설정 유지/비활성화 의사를 운영자가 결정해야 한다. 실제 사용·공유 여부는 이번 화면만으로 확정하지 않는다. 광고·방문자 추적 미도입 방침과도 구분한다.

## 처리근거 평가안 — 운영자 미승인

권리행사: 법 제15조 제1항 제2호는 법정 요청을 처리하기 위해 필요한 회신 주소·요청 범위·최소한의 본인/대리인 확인정보에 적용을 검토한다. 법 제35~38조의 실제 의무와 연결되는 범위에 한정하며, 자발적으로 보낸 모든 첨부에 적용하지 않는다. 문의 발송 자체를 포괄 동의로 간주하지 않는다.

기술 문의: 제15조 제1항 제6호는 정당한 이익이 정보주체 권리보다 **명백히 우선**하고 상당한 관련성 및 합리적 범위가 있어야 한다. 아래는 평가 초안이며 요건 충족·운영자 승인 결론이 아니다.

| 평가 | 제안 범위 | 비교·제한 / 남은 결정 |
|---|---|---|
| 목적 | 이용자가 요청한 오류 해결·회신, 서비스 안정화 | 광고·홍보·영업·프로파일링으로 재사용 금지. 단순 운영 편의만으로 우선성 주장 불가 |
| 필요성 | 회신 주소, 오류 설명, 재현에 필요한 최소 환경정보 | 비식별 도움말로 해결 가능한 부분은 개인정보 불필요. 신분증·전체 백업·전체 화면 대신 마스킹한 부분 자료. 답변이 필요 없는 집계는 식별정보 제거 가능성 우선 검토 |
| 기대와 권리 | 직접 문의한 이용자는 해당 문제의 답변을 예상할 수 있음 | 예상 가능성만으로 명백한 우선성 충족 아님. 첨부의 고객·제3자·민감정보는 예상 범위 밖일 수 있음 |
| 영향 완화 | 최소 수집, 목적 달성 후 지체 없이 삭제, 광고·홍보 금지, 접근 보안 | 불필요한 첨부는 활용하지 않고 삭제. 일반 기술 문의에 본인확인 자료를 일괄 요구하지 않음 |
| 예외 | 민감정보·제3자 정보·과도한 요청은 별도 분류 | 제6호로 모두 처리하지 않음. 최소화해 다시 받거나 적용 가능한 별도 근거 확인 전 이용 중단 |
| 승인 기록 | 목적·항목·대안·영향·우선성 판단·보호조치·승인일/승인자 기록 제안 | 운영자가 실제 처리 유형별 평가를 검토·채택해야 함. 아직 날짜·승인 또는 processingBasis 값 입력 안 함 |

기존 목적 제한·최소화·신속 삭제 운영은 확정되어 있다. **이번 법적 우선성 평가의 채택은 별개**다. 6호가 성립하지 않는 문의는 유효한 동의 등 실제 가능한 근거를 별도 검토해야 하며 현재 mailto 링크가 동의 절차를 대신하지 않는다. 권리행사 처리기한은 기존 문의 문서의 요청별 절차를 유지하며 기술 문의까지 일률적인 법정 기한을 만들지 않는다.

## 5개 미확정 필드: 현재 판단

| 필드 | 확정 가능한 사실·공식 문서 범위 | 부족한 근거 / 공개 전 할 일 |
|---|---|---|
| processingBasis | 권리행사 2호의 법정 필요 범위; 기술 문의 6호 평가 초안; 최소화·삭제·홍보 금지 정책 | 기술 문의 유형별 명백한 우선성 판단과 운영자 채택. 목적별 문안 확정 전 공란 유지 |
| providerRetention | 문의 목적 달성 후 지체 없이 삭제, 브라우저 데이터는 사용자 삭제까지. Vercel Runtime Logs는 Hobby 1시간 안내 | 1시간을 CDN·보안·모든 로그로 확장 금지. 독립 처리자의 모든 기록 기간을 AdLens 기간으로 입력할 필요는 없음. AdLens 책임의 위탁/보관 기록이면 그 범위와 기간 확보 |
| thirdPartyDisclosure | 캠페인 업로드·판매 기능 없음. 사이트 요청은 Vercel로, 이메일은 NAVER로 처리 | 전송 경로만으로 법17조 제공 여부 확정 불가. 업체 독립 수집과 AdLens 제공 업무를 나누어 해당 시 근거·수령자·목적·항목·기간 정리 |
| processors | Vercel 호스팅 및 NAVER 개인 메일 사용. Vercel Notice의 독립 처리와 DPA의 고객 지시 처리 구분 | DPA Enterprise/Pro 범위를 Hobby에 자동 적용 금지. NAVER 자체 수탁자 목록도 AdLens 계약 증거 아님. 실제 위탁이면 법26조 문서화·수탁자/업무 공개 필요 |
| internationalTransfers | 해외 업체의 이용자 직접 수집은 국내 처리자의 이전과 구분. 캠페인 앱 업로드 없음 | 모든 Vercel 처리가 독립 수집이라고 단정 금지. AdLens 책임의 국외 제공·위탁·보관이면 법28의8 근거와 국가·수령자/연락처·항목·시기/방법·목적/기간·거부 절차/효과 확인 |

현재 소프트웨어 가드는 5개 모두 확정값을 요구하므로 공란 상태에서 정식 공개는 차단된다. 이는 모든 업체 내부 기록을 반드시 조사해야 한다는 법적 결론과 다르다. 적용 범위를 먼저 매핑하고 해당하는 고지값을 확보해야 하며, 근거 없이 '해당 없음' 또는 '확인 중'으로 채워 가드를 통과시키지 않는다.

2026-11-27 재검토: 이번 설정 확인으로 Hobby와 Web Analytics 미활성화, 학습 설정 등 운영 사실은 보완되었지만 위 5개 필드 중 최종 확정 가능한 필드는 없다. processingBasis의 기술 문의 평가 승인, providerRetention의 처리별 기간, thirdPartyDisclosure/processors의 실제 관계, internationalTransfers의 적용 범위·수령자·국가 등은 여전히 미확정이다. Model Training ON만으로 캠페인 제공·국외 이전을 추정하거나, Hobby 확인만으로 DPA 적용을 확정하지 않는다. 기존 평가안·법령 근거는 보존하고 추가 법률 조사는 하지 않았다.

NAVER 삭제 도움말(아래)은 삭제/복구 동작에 관한 자료다. 제공업체 내부의 모든 기록·백업 보존기간, 즉시 완전 삭제, AdLens와의 위탁계약을 증명하지 않는다. 이번 공개 페이지 조회에는 제목·탐색만 노출되어 본문 삭제 세부사항은 새로 확인하지 못했다. 받은편지함·보낸편지함·휴지통·실제 관리 사본 삭제 절차는 기존 확정 운영 기준대로 유지한다.

## 근거

- [현행 개인정보 보호법](https://www.law.go.kr/법령/개인정보보호법): 제15·16·17·21·26·28의8·30·35~38조. 요청별 시행령 검토는 기존 문의 문서 참조.
- [공식 국외이전 안내](https://www.privacy.go.kr/front/contents/cntntsView.do?contsNo=367): 직접수집과 국내 처리자의 국외 제공·위탁·보관 구분.
- [Vercel Privacy Notice](https://vercel.com/legal/privacy-notice): 독립 처리 적용범위, 고객 지시 처리 제외, 접속정보·보유 일반원칙. 실제 팀 설정/계약의 증명 아님.
- [Vercel DPA](https://vercel.com/legal/dpa): Enterprise·Pro 문언 및 고객 지시 처리 범위. Hobby 적용 확정 근거로 사용하지 않음.
- [Vercel Terms](https://vercel.com/legal/terms): Hobby 적용 조건과 데이터 역할의 일반 규정. AdLens 개별 업무 분류는 별도.
- [Runtime Logs](https://vercel.com/docs/logs/runtime): 해당 제품의 보존기간만 참조.
- [NAVER 개인정보처리방침](https://policy.naver.com/rules/privacy.html): NAVER 자체 처리 고지. AdLens의 별도 계약·위탁 여부와 구분.
- [NAVER 삭제 도움말](https://help.naver.com/service/30029/contents/21313?lang=ko): 제목 '삭제된 메일이 휴지통에 없을 경우'. 이번 본문 확인 제한은 위에 기록.

## 검증 및 다음 승인

2026-11-26 실행 결과:

- 저장소 `node tests/run.cjs`: 165개 통과(캠페인31, 진단25, 글꼴5, 숫자37, 공개/광고 비활성38, 용어29). Production 공개 차단도 포함.
- 앱 `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`: exit 0.
- 앱 `VERCEL_ENV=preview ADSENSE_MODE=off node node_modules/vite/bin/vite.js build --config vite.config.ts`: 성공, 1615 modules. 최적화 Preview 산출물이며 Production 배포가 아님.
- 로컬 최적화 Preview 127.0.0.1:5181, 격리 Chrome: `node tests/browser-privacy.cjs` 9그룹, `node tests/browser-smoke.cjs` 24그룹 모두 exit 0.
- 12항·목차/앵커·푸터·mailto·localStorage·360/768/1280px·KPI/진단/예산/캠페인/CSV/JSON 확인. privacy 검사에서 광고·GA·CMP·외부 Google Fonts 대상 네트워크 요청 0건.
- `git diff --check`: 통과(LF→CRLF 예정 경고만 있음). 설정/TSX/계산/저장 코드는 diff 없음.
- 최초 로컬 서버 실행은 sandbox EACCES. 정상 승인된 동일 로컬 서버 실행으로 해결했고 검사를 개별 실행했다. 보안 제한 우회 없음.
- 별도 커서203사례·글꼴24화면·Safari/Firefox·실물 모바일·OS 메일 앱은 이번 문서 수정에서 재실행하지 않았다. Vercel 대시보드의 미확인 설정은 브라우저 네트워크 검사만으로 확정하지 않는다.

당시 연결 도구가 반환한 Preview는 `https://ad-lens-n1fspg1h9-crazy2413-4702.vercel.app` (READY)다. 위 문서 작업의 새 배포가 아니며 이 URL에서 위 로컬 브라우저 회귀를 실행한 것은 아니다.

2026-11-27 문서 반영: 기존 결과를 보존하고 diff 범위·문서 링크·공개 설정 유지 여부만 검사한다. 소스코드 변경이 없으므로 전체 자동 테스트·TypeScript·빌드·브라우저 검사를 로컬에서 반복하지 않는다. 사용자가 승인한 Commit·Push 이후의 GitHub Actions 및 자동 Preview 결과는 PR #5와 최종 보고에 기록한다. Draft 유지, main 병합·Production 배포·Release·설정 변경 없음. AI 학습 설정 변경, 광고 코드 정리, 기술 문의 평가안 채택 및 정식 공개는 별도 결정 사항이다.

## 2026-11-27 운영자 결정 및 구현 갱신

운영자는 팀 Improve models with my data를 직접 OFF로 변경했다고 확인했다. 이후 프로젝트별 토글은 표시되지 않는다고 별도로 보고했다. 에이전트가 변경·재조회한 사실은 아니며 프로젝트 개별 토글을 OFF로 조작했다고 기록하지 않는다. 팀 설정을 다시 ON으로 바꾸지 않는다.

[Vercel 공식 안내](https://vercel.com/changelog/updates-to-terms-of-service-march-2026)는 팀 단위 거부 및 향후 공유 중단을 설명하고, 프로젝트별 선택은 팀 공유가 켜진 경우에 안내한다. 이에 따라 팀 차원의 거부가 적용되는 것으로 해석한다. 과거 공유의 소급 취소나 일반 호스팅·보안 처리가 중단됐다는 뜻은 아니다. 다른 팀 프로젝트에도 영향을 주는 팀 설정이며 localStorage 캠페인 전송 여부와는 별개다.

기술 문의 정당한 이익 평가안 채택·요건 검토를 운영자가 승인했다. [평가 및 문안 후보](inquiry-legitimate-interest-assessment.md)에 조건·예외·최소화 및 처리근거 후보를 기록했다. 이전 미승인 표기는 당시 이력으로 보존한다. 현재도 5개 설정 필드·시행일 공란, draft/reviewed:false 및 공개 차단 유지.

광고 정리 구현: 미사용 adsense.ts 및 로더 mock 제거, publication.ts의 광고 타입·검증·계정 메타·동적 seller 생성 제거. 개인정보 가드와 Preview noindex 유지. public/ads.txt의 주석만 있는 정적 파일을 개발·Preview·향후 Production에 공통 제공하며 기존 Vercel text/plain 및 자체 경로 유지. no-advertising.ts는 레거시 설정 거부만 수행한다. ADSENSE_MODE=off/미설정은 호환되지만 verify/live/auto 및 남은 계정·seller 값은 거절한다. 환경변수 예제에서 계정 설정 제거. 정상 광고 분석 용어·화면·저장 로직 변경 없음. 과거 준비 계획은 실행하지 않는 이력이다.

테스트 변경: 공개/광고 38개 중 광고 구현 전용 21개를 삭제하고 가드 독립성·잘못된 이메일·레거시 설정 거부·정적 ads.txt 검사 12개로 대체해 29개가 되었다. 나머지 127개 유지, 전체 156개. 브라우저의 광고·추적·CMP·외부 Fonts 부재 검사는 보존한다.

### 중단 후 최종 검증

- 4261803 기준 로컬 미커밋 12개(수정8, 삭제1, 신규3)를 보존했다. 원격 동일, 충돌 없음. 중단 전 구현을 다시 작성하지 않았다.
- 중단 전 전체 단위156개, TypeScript, Preview 최적화 빌드 통과 기록과 현재 코드가 일치한다. 이후 실행 코드 변경 없어 반복하지 않았다.
- 중단 당시 실행 중이던 로컬 Chrome 결과 회수: privacy9그룹·smoke24그룹 모두 exit0. 12항/목차/앵커/직접접근/새로고침/noindex/mailto/푸터, 360·768·1280px, localStorage/복원/캠페인/CSV/JSON/KPI/진단/예산 확인.
- privacy 검사에서 실제 /ads.txt HTTP200, text/plain, 주석만 있음, pub ID/HTML 없음 확인. 광고 메타/스크립트 부재 및 광고·GA·CMP·Google Fonts 대상 요청0건.
- 이전 Production draft 및 verify 빌드 거부 통과를 보존. 추가 실제 빌드에서도 live/auto/ADSENSE_PUBLISHER_ID/ADSENSE_ADS_TXT_LINE 각각 거부 확인. 실패가 의도된 검사이며 성공 배포를 실행하지 않음.
- publicationErrors 함수 내용은 줄바꿈 정규화 후 기존과 동일. 최초 문자 비교는 CRLF/LF 차이로 실패했으나 정규화 후 통과, 로직 수정 없음. config/페이지/컴포넌트/계산/저장/워크플로 변경 없음.
- 별도 커서203사례·실물 모바일·Safari/Firefox·OS 메일 발송은 이번 범위에서 미실행. 새 원격 Preview 및 CI 결과는 PR #5에 최종 기록한다.
