# Vercel 공식 자료 검토 — 2026-11-25

기준 커밋 63881b2dcc25ce0ede6fc6fe0f5dd2333448b95f, 로컬/원격 동일·미커밋 변경 없음 확인 후 작업. Vercel Compliance의 구체적 답변은 미수신(th_01M7VX0PAQ4E7GXX9NSD0CZDCF). 이 문서는 법률상 완전성 보증이나 공개 승인이 아니다.

## 직접 확인한 자료와 적용 범위

- [Privacy Notice](https://vercel.com/legal/privacy-notice): 마지막 갱신 2026-06-01. Applicability, Information We Collect from Customers/Automatically, How We Use/Retain/Transfer Information 확인. controller로 처리하는 정보에 관한 안내이며 DPA에 따른 고객 지시 processor 처리는 제외한다. 모든 수집항목이 AdLens 방문자에게 적용된다는 의미가 아니다.
- [Terms](https://vercel.com/legal/terms): 마지막 갱신 2026-10-19. §4 Hobby는 별도 명시가 없으면 모든 약관 적용, 개인/비상업 용도. §11.1은 Content/Account/System Data를 DPA·Privacy Policy에 따라 해당 역할로 처리한다고 규정한다. §11.4는 트래픽·텔레메트리·로그 등 System Data를 구분한다. 방문자를 운영자 계정정보와 혼동하지 않는다. 별도 시행일은 확인한 표기에 없으므로 갱신일을 시행일로 바꾸지 않는다.
- [DPA](https://vercel.com/legal/dpa): 갱신 2026-03-17, 시행 2026-03-31. §1은 Enterprise 계약과 Enterprise/Pro의 processor 처리에 적용됨을 명시. 약관의 참조만으로 Hobby 적용을 추정하지 않는다. §2의 Customer Data/Contact Data/Service-Generated Data 구분도 확인했다.
- [Documentation](https://vercel.com/docs), [Runtime Logs](https://vercel.com/docs/logs/runtime): 후자 갱신 2026-08-28, Limits의 Hobby 런타임 로그 한도 1시간. 이는 해당 기능의 보관/조회 한도이며 전체 CDN·보안·내부 백업의 삭제기간 근거가 아니다. AdLens는 정적 앱이므로 Functions 로그를 모든 방문기록과 동일시하지 않는다.
- [2026 작성지침](https://www.privacy.go.kr/front/bbs/bbsView.do?bbsNo=BBSMSTR_000000000049&bbscttNo=20885): 게시 2026-04-24. 공식 PDF 다운로드 후 인쇄쪽42~46(PDF44~48쪽)의 위탁·국외 수집/이전 부분을 확인했다. 웹 도구의 첨부 형식 오류 이후 pypdf로 실제 본문을 읽었다. 지침 게시일은 법령 시행일이 아니다.
- [국가법령정보센터](https://www.law.go.kr/법령/개인정보보호법): 현행 표기 2026-09-11 시행, 법률21445호. [제28조의8 고지항목](https://law.go.kr/LSW/lsLinkCommonInfo.do?lsJoLnkSeq=1029332501) 원문 확인. 제26조 링크는 웹 추출에서 조문 본문이 표시되지 않아 그 링크를 읽었다는 이유로 원문 확인 완료라고 주장하지 않는다. 제26조 관련 검토는 공식 작성지침42~43쪽의 위탁 고지·문서화 설명을 함께 근거로 한다.

## 사실·불확실성·추가 조치

| 항목 | 분류 | 공식 자료로 확인된 사실 | 근거 URL | 남은 불확실성 | 공개 전 추가 조치 |
|---|---|---|---|---|---|
| 방문자 정보 | 공식 자료로 확인됨 | 고객 사이트 방문자 IP·IP 기반 도시/국가·시스템 정보, 일반적인 기기·요청/로그 항목 안내 | [Notice](https://vercel.com/legal/privacy-notice) | AdLens 실제 항목별 범위·설정 | 일반 목록을 실측 수집 목록으로 단정하지 않고 적용 범위 확인 |
| 처리 목적 | 공식 자료로 확인됨 | 서비스 운영·유지보수·문제 해결·보안 목적 | [Notice](https://vercel.com/legal/privacy-notice) | 각 방문기록의 전체 목적 | 광고/마케팅 등 업체의 다른 목적을 AdLens에 자동 적용하지 않기 |
| 일반 보관 기준 | 공식 자료로 확인됨 | 정당한 목적에 필요한 최소기간, 필요 종료 시 삭제/익명화, 삭제 불가 백업의 안전 보관 | [Notice](https://vercel.com/legal/privacy-notice) | AdLens 기록별 종료조건 | 본문에는 업체 일반 기준으로 귀속하여 표시 |
| 전체 보유기간 | 공식 자료만으로는 확인 불가 | 런타임 로그 한도만 특정 가능 | [Logs](https://vercel.com/docs/logs/runtime) | 접속/CDN/보안/백업 전체 기간 | 기록별 기간·삭제 예외 자료 요청 |
| Hobby DPA 적용 | 공식 자료만으로는 확인 불가 | 공개 DPA 대상은 Enterprise·Pro, 약관은 적용 가능한 문서 참조 | [DPA](https://vercel.com/legal/dpa), [Terms](https://vercel.com/legal/terms) | Hobby 별도 계약/적용 규정 | 운영 계정 계약 및 Vercel 답변 확인. 적용도 부적용도 추정하지 않기 |
| 위탁·제3자 제공 관계 | 법률 적용 판단 필요 | Notice와 DPA는 controller/processor 업무를 구분 | [Notice](https://vercel.com/legal/privacy-notice), [Terms](https://vercel.com/legal/terms) | 한국법상 AdLens 접속정보의 업무별 관계 | 처리 목적·지시권·계약/실제 흐름을 근거로 법26조/17조 적용 검토 |
| 국외 처리·이전 | 법률 적용 판단 필요 | Notice는 미국 및 기타 관할에서의 처리 가능성을 설명 | [Notice](https://vercel.com/legal/privacy-notice), [법](https://www.law.go.kr/법령/개인정보보호법) | 실제 모든 국가·수령자·직접수집/이전 구분·적법 근거 | 회사 소재지나 배포리전으로 단정하지 말고 경로별 근거 확보 |

## 정식 공개 전에 꼭 필요한 판단

미확정 사항 전부가 모든 서비스에 무조건 적용되는 것은 아니다. 그러나 적용 여부를 모르는 채 삭제하거나 링크 하나로 대체해서도 안 된다.

- 위탁에 해당하면 수탁자(해당하는 재수탁자 포함)와 업무를 특정하고, 법26조에 따른 문서화·감독 등 요건을 검토한다. 공개 DPA가 있다는 사실만으로 한국법 요건 충족을 선언하지 않는다.
- 국외 이전에 해당하면 법28조의8의 허용 근거와 항목·국가·시기/방법·수령자 연락처·목적/기간·거부 절차/효과를 확정해야 한다. 국외 직접 수집은 이전과 구분하고 해당하는 국가 안내를 검토한다. 일반적인 서비스 이용 동의 문구를 한국법상 국외 이전 동의로 치환하지 않는다.
- 제3자 제공에 해당하면 그 근거·수령자·목적·항목·기간을 검토한다. 수탁 처리와 중복·모순 없이 고지한다.
- 국가/수령자/기간 등 적용되는 필수 정보는 내부 검토표에만 남겨둔 상태로 정식 공개할 수 있다고 판단하지 않는다. 별도 적용 관계가 확인되면 본문에 반영한다.
- 담당자 회신 자체가 유일한 법정 증빙이라고 단정하지 않는다. 실제 적용 계약·프로젝트 설정·기록별 정책 등 다른 확실한 자료로도 검토할 수 있지만 현재 공개 문서만으로는 부족하다.
- 네이버 관련 기존 안내, 문의 보유/삭제 정책, 목적별 근거 미확정, 시행일 공란은 변경하지 않는다.

## Reddit 참고 범위

[해당 게시물](https://www.reddit.com/r/webdev/comments/1jn21ps/do_i_need_to_add_anything_to_my_privacy_policy_if/)과 댓글을 직접 확인했다. 업체 이용 사실·정보 유형을 먼저 쓰고 공식 링크를 덧붙이는 작성 방식만 참고했다. 댓글의 reseller 호칭, 과거 개인정보 문서 해석 또는 법률 의견을 AdLens의 계약 관계로 채택하지 않았다.

## 제3·4·5항 전후

| 항목 | 이전 | 변경 후 |
|---|---|---|
| 3 | 외부 기록의 전체 기간이 확인 중이라는 설명 | Vercel 일반 보관/삭제 기준을 업체 설명으로 소개하고, 전체 기간 미확정·런타임 한도와 차이를 명시. 네이버 문구 별도 보존 |
| 4 | 미확정 법적 관계 위주 | 사이트 접속→Vercel, 이메일 발송→네이버의 흐름을 광고 데이터 전송과 구분. 법적 관계 미확정 유지 |
| 5 | 호스팅 사실 뒤에 미확정 사항 나열 | 호스팅 이유→방문자 정보→목적→공식 링크→추가 법적 확인 순서. 공개 DPA 범위와 Hobby 판단 한계 명시 |

이번 조사로 확인한 것은 공개 문서의 설명과 적용대상 문언이다. AdLens의 한국법상 처리 관계나 국외 이전 적법성까지 해결한 것이 아니다.

## 보존·검증

12개 제목·목차·앵커·레이아웃·푸터, publication.json, 앱 기능/저장 구조는 변경하지 않는다. 브라우저 검사에 제3~5항의 사실/미확정 구분, 공식 링크 및 기존 네이버 안내 보존을 추가한다. 실행 결과와 최신 Preview는 Draft PR #5에 기록한다.

- 자동 테스트 `node tests/run.cjs`:164개 통과(Production 초안 차단 포함).
- 앱 폴더 TypeScript `node node_modules/typescript/bin/tsc -p tsconfig.json --noEmit`:통과.
- 앱 폴더 `VERCEL_ENV=preview ADSENSE_MODE=off node node_modules/vite/bin/vite.js build --config vite.config.ts`:통과.
- 최적화 로컬5177:privacy9그룹, smoke24그룹 통과. 8경로/360·768·1280px, 앵커·메일·네트워크·저장 보존 포함.
- 제1·2·6~12항과 네이버 문단 원문 보존을 HEAD 비교로 확인. 초기 비교는 Git LF/로컬 CRLF 차이로 실패했고 줄바꿈만 정규화하여 동일함을 확인했다. 설정·푸터 diff 없음.
- 공식 Vercel 링크는 실제 웹 응답/본문 확인과 브라우저 href/rel 검사로 확인. 메일 발송·OS 앱 실행·실물 모바일/Safari/Firefox는 수행하지 않았다. 이번 범위에서 커서 전용203사례·글꼴 전용24화면 재실행은 하지 않았으며 기존 결과와 구분한다.
