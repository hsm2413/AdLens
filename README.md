# AdLens — 목표 기반 광고 성과 분석 웹앱

무료·비회원 광고 성과 분석 도구입니다. KPI 분석·성과 진단·광고 예산 계산기·캠페인 관리 및 비교·CSV/JSON 백업을 제공합니다. 데이터는 브라우저에서 처리하며 광고와 방문자 추적을 사용하지 않습니다. 개인정보처리방침은 /privacy에서 확인할 수 있습니다.

## 핵심 기능

- 광고비/노출수/클릭수/전환수/매출 5개를 입력하면 CTR·CPC·CVR·CPA·ROAS 즉시 계산
- 효율성·전환·재무 지표 및 각 계산식/설명, 퍼널, CSV 다운로드
- 목표 ROAS 설정 → 필요 매출/전환수/CVR/목표 CPC 역산
- 전환율 개선 vs CPC 개선 경로 선택 → 매체·전환 유형 기반의 대조군 A·실험군 B·성공 확인 지표 표시
- 실험 계획 텍스트 복사, 선택적 마진율 입력으로 손익분기 ROAS 산출
- 조건부 예산 시뮬레이션, localStorage 입력값 및 목표 설정 보존, 모바일 반응형 UI

**분석은 규칙과 수식 기반이며 AI API 또는 Gemini를 호출하지 않습니다.** 실제 병목이나 인과관계는 입력된 집계값만으로 확인할 수 없으므로 실험 가설로 구분합니다.

## 주요 변경 파일

- `artifacts/adlens/src/App.tsx`: 홈 문구·성과 진단 화면 개편, 목표 설정 및 실행 노트
- `artifacts/adlens/src/lib/decision-engine.ts`: 독립적으로 테스트할 수 있는 목표 역산 계산 모듈
- `tests/decision-engine.test.cjs`: 25개 핵심 산술 및 예외·실험 템플릿 테스트
- `AdLens_V1.1_개선기획안.md`: 사용자 피드백, 유사 서비스 비교, 서비스 방향과 테스트 기준

## 실행 방법

Node.js 20+ 및 pnpm 10.x 필요. 기존 Replit 모노레포 구조를 유지했습니다.

```bash
corepack enable
pnpm install
pnpm --filter @workspace/adlens dev
```

로컬 주소: `http://localhost:5173`

```bash
pnpm --filter @workspace/adlens typecheck
pnpm --filter @workspace/adlens build
pnpm exec node tests/decision-engine.test.cjs
```

빌드 결과: `artifacts/adlens/dist/public`

## GitHub/Vercel 배포

- 이 ZIP의 **AdLens 폴더 내용 전체**를 GitHub 저장소 루트에 업로드합니다. `node_modules`, `dist`, 비밀번호/토큰 파일은 업로드하지 않습니다.
- 기존 `hsm2413/AdLens` GitHub 저장소의 `artifacts/adlens/src/App.tsx`를 교체하고 새 `artifacts/adlens/src/lib/decision-engine.ts`를 추가하는 방식으로 반영할 수도 있습니다.
- Vercel의 기존 `ad-lens` 프로젝트는 `Root Directory = artifacts/adlens`, `Framework Preset = Vite` 설정을 그대로 유지합니다.
- `main`에 푸시하면 Vercel이 연결된 Git 저장소에서 다시 배포합니다. **이번 수정본은 GitHub에 자동 반영되지 않았습니다.**
- V1.0.0 Release 태그는 그대로 두어 이전 코드를 보존합니다. 수정본 검증 후 새 버전으로 등록할 수 있습니다.

## 계산 시나리오 테스트

- 광고비 500,000 / 노출 100,000 / 클릭 2,500 / 전환 100 / 매출 2,000,000
- 현재 ROAS 400%, 목표 500% → 필요 매출 2,500,000 / 추가 500,000 / 전환 125 / 목표 CVR 5.00% / 목표 CPC 160원
- 마진율 25% → 손익분기 ROAS 400% / 광고비 차감 기여액 0원

## 검증 범위

순수 계산 모듈 20개 테스트와 TS/TSX 구문 분석을 통과했습니다. 다만 이 작업 환경에서는 npm 레지스트리 연결이 제한되어 `pnpm install` 및 실제 Vite 빌드/브라우저 런타임 검증은 완료하지 못했습니다. GitHub/Vercel 반영 후 테스트하세요.
