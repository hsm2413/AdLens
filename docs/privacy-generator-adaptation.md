# App Privacy Policy Generator 생성본을 AdLens에 맞게 수정한 기록

작성 기준: 2026-11-26 / AdLens Draft PR #5 (`feature/adsense-privacy`)

## 목적과 결론

운영자가 [App Privacy Policy Generator](https://app-privacy-policy-generator.firebaseapp.com/)의 Simple / Web App / Individual 항목을 선택해 생성한 **영문 개인정보처리방침 전문**을 기존 AdLens 개인정보처리방침과 대조했다.

생성본은 일반적인 앱을 가정한 자동 문구가 다수 포함되어 있으므로 그대로 게시하지 않는다. 실제 사용자에게 보이는 정식 문안의 **기준 파일은 `artifacts/adlens/src/pages/privacy.tsx`**이며, 기존 한국어 12개 항목을 보존한다. 생성본의 타당한 개념을 해당 항목에 통합하고, 사실과 다른 자동 문구를 제거/대체한다. 이 문서는 법적 적합성을 보증하지 않으며 외부 기관·Vercel·네이버에 추가 문의하지 않는다.

## 생성본의 항목별 처리

| 생성본 소제목 또는 주장 | AdLens에 반영한 사항 | 조치 및 이유 |
|---|---|---|
| Privacy Policy / Service Provider | AdLens 서비스명, 개인 운영자, 이메일 | 기존 제10항과 도입부에 유지. 개인정보 정책은 국문으로 제공 |
| Information Collection and Use | 브라우저 입력, 메일 문의, Vercel IP·접속정보 | 제1·2항으로 분리. 별도 방문자 체류시간 추적을 설치했다고 주장하지 않음 |
| Cookies and tracking technologies | localStorage 이용과 자체 추적 쿠키·SDK·픽셀 미사용 | 제6항에 명확히 반영. 호스팅 제공자의 처리와 구별 |
| Your Rights | 열람·정정·삭제·처리정지, 동의 철회, 문의 이메일 | 제7·10항 유지 |
| Your California privacy rights | 실제 적용 근거가 확인되기 전까지 일반 문구를 그대로 추가하지 않음 | 캘리포니아 법률상 요구 여부를 국가/대상 확인 없이 선언하지 않음 |
| Marketing communications | 문의 주소/내용을 광고·홍보 메일 발송에 사용하지 않음 | 제2항에 명시; 생성본의 마케팅 메시지 가능 문구 폐기 |
| Third Party Access / anonymous aggregated data sent periodically | 광고·캠페인 데이터 외부 전송 없음, 별도 외부 분석업체로 정기 집계 전송 없음 | 제4항에 명시; 생성본의 정기 전송 주장은 AdLens 운영과 불일치 |
| International Data Transfers / SCCs | Vercel·네이버 사용과 공식 처리방침 링크, 국외 이전 적용 가능성 별도 판단 | 제5항 유지; EU SCC 체결·동의 확보 등 근거 없는 법적 주장을 반영하지 않음 |
| Opt-Out Rights | 브라우저 데이터 삭제 및 이메일 문의권리 행사 | 제7·8항. 사이트 이용 중단만으로 기존 데이터가 모두 삭제되지는 않음을 구분 |
| Data Retention (use + 12 months, logs 24 months, aggregate forever) | 브라우저 저장 정책, 이메일 목적 달성 후 삭제, 업체 일반 보유 기준 | 제3항. 생성본의 12/24개월·무기한 임의 보유 주장 전면 폐기 |
| Data Deletion / account deletion | 계정이 없고 브라우저 저장 데이터는 이용자가 직접 삭제, 문의 메일은 운영자 처리 | 제7·8항. 운영자가 localStorage를 원격 삭제할 수 있다고 주장하지 않음 |
| Children / “under years of age” | 자동 생성된 불완전 연령 제한 문구 사용하지 않음 | 연령 기준·미성년자 처리 실제 사실을 확인하지 않고 나이를 만들어 넣지 않음 |
| Security | HTTPS, 암호화되지 않은 localStorage, 메일 2단계 인증 및 실제 조치 | 제9항 보존 |
| Data Breach Notification | 법정 통지·신고 의무가 적용되는 사고 시 해당 절차에 따라 대응 | 제9항에 조건부 표현으로 보완 |
| Changes / previous versions | 변경사항·시행일 안내 | 제12항. 이전 문서를 항상 열람 제공한다는 이행 미확인 약속은 추가하지 않음 |
| Your Consent | 이메일 발신을 모든 개인정보 처리의 포괄 동의로 간주하지 않음 | 제2항 초안 안내와 제7항에 반영. 구체적인 적법 처리근거는 별도 판단 |
| Contact Us | `crazy2413@naver.com` | 제10항과 푸터의 기존 `mailto:` 링크 유지 |
| Effective date: 2026-11-26 | 정식 배포일 확정 전 미설정 | 생성 도구에 입력한 날짜를 실제 시행일로 오인하지 않음 |

## 적용 파일과 보존 사항

- `artifacts/adlens/src/pages/privacy.tsx`: 사실과 다른 자동 생성 문구를 유입하지 않고 실제 운영 방식에 맞춰 일부 안내를 강화. 12개 항목/목차/앵커/디자인/운영자/공식 링크 유지.
- `tests/browser-privacy.cjs`: 마케팅 발송, 정기 데이터 전송, 자체 추적 SDK·픽셀 및 허위 기간·국외계약·미완성 아동 연령 문구가 다시 들어가지 않도록 확인 추가.
- `artifacts/adlens/config/publication.json`: 변경 없음. `status: draft`, `reviewed: false`, `effectiveDate: ""` 및 법적 검토 필드 유지.
- Production 메인 병합·배포·릴리즈·광고 활성화 없음.

## 공개 전 실제 확인할 범위

웹앱의 기능과 기록 흐름은 코드와 공식 공개 자료로 상당 부분 확인했다. 생성기 출력이 개인정보보호법 준수 증명서가 되는 것은 아니다. Vercel·네이버의 위탁/제3자 제공·국외 이전 관계, 그 결과로 적용될 수 있는 **법정 필수 고지사항**, 이메일 문의의 목적별 처리근거 등은 별도로 검토해야 한다.

그러나 **공식 담당자 회신이나 전화 상담 자체가 모든 소규모 웹서비스의 필수적인 사전 승인 절차는 아니다**. 확인되지 않은 수령 국가, 계약상 DPA, 보유기간을 생성기에서 제시한 수치로 채우지 않는다. 공개 의사결정은 운영자가 적용되는 필수 사항과 실제 운영 사실을 대조한 후 별도로 승인한다.

수정된 문안 미리보기: 기존 Draft PR #5의 Vercel Preview `/privacy`. 운영 중인 Production과는 별개.
