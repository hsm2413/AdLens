# AdLens — 광고 성과 분석 웹앱

Replit에서 제작한 AdLens를 기존 기능을 유지한 채 광고 성과 계산기 스타일의 UI로 개편한 소스 코드입니다.

## 변경 내용

- 홈: 밝은 화이트·블루 기반의 서비스 소개 화면
- 데이터 입력: 5개 지표 입력, 실시간 KPI 미리보기, 예시 데이터 채우기
- 성과 분석: 효율성/전환/재무 지표를 구분한 카드, 계산 공식 및 설명
- 신규 보조 지표: CPM, RPC, RPM, AOV, ACOS, 광고비 차감 잔여액
- CSV 결과 다운로드 (광고비 차감 잔여액은 순이익이 아님)
- 기존 KPI 계산, 전환 퍼널, 캠페인 진단, 예산 시뮬레이션, 입력 검증 및 localStorage 보존
- Vite의 Replit 전용 환경변수 필수 조건 제거로 로컬·Vercel 빌드 가능하게 설정

## 실행 방법

Node.js 20+와 pnpm 10 필요. (Replit 원본과 같은 모노레포 구조)

```bash
corepack enable
pnpm install
pnpm --filter @workspace/adlens dev
```

로컬 웹 브라우저에서 `http://localhost:5173`에 접속합니다.

## 프로덕션 빌드

```bash
pnpm --filter @workspace/adlens build
```

결과 폴더는 `artifacts/adlens/dist/public`입니다.

## Vercel 배포

1. GitHub에 이 저장소 전체를 업로드합니다.
2. Vercel에서 저장소를 Import합니다.
3. **Root Directory: `artifacts/adlens`** 로 설정합니다.
4. 프로젝트에 있는 `vercel.json`의 build/output/rewrites 설정을 확인하고 Deploy합니다.
5. SPA 내부 경로(`/input`, `/dashboard`, `/diagnosis`, `/simulation`)에 직접 접속해도 `index.html`로 돌아가도록 rewrite를 설정했습니다.

## 정확도 및 주의사항

- CTR/CPC/CVR/CPA/ROAS 계산은 원본 로직 그대로입니다.
- 0으로 나누는 경우 지표를 '—'로 표시합니다.
- 업계 평균 대비 좋음/나쁨을 일률적으로 판단하지 않습니다.
- 매출에서 광고비만 차감한 숫자는 마진이나 영업이익이 아닙니다.
- 진단/시뮬레이션은 입력 데이터에 기반하며 실제 성과 보장을 뜻하지 않습니다.
- 브라우저 저장 데이터는 다른 기기와 자동 동기화되지 않습니다.

## 검증 현황

TS/TSX 구문 분석 및 핵심 계산값 검증은 수행했습니다. 현 실행 환경에는 pnpm 의존 패키지가 없고 외부 레지스트리 접속도 불가해 실제 Vite 빌드와 브라우저 런타임 검증은 수행하지 못했습니다. 배포 전 위 명령으로 빌드·모바일 화면·입력값 보존 등을 직접 확인하세요.
