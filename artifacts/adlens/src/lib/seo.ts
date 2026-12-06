export const siteOrigin = 'https://ad-lens-alpha.vercel.app';
export const seoPages: Record<string, {title: string; description: string; index: boolean}> = {
  '/': {title:'AdLens | 무료 광고 성과 분석 및 KPI 계산기', description:'CTR·CPC·CVR·CPA·ROAS 계산부터 광고 성과 진단, 광고 예산 계산 및 캠페인 비교까지 무료로 이용하세요.', index:true},
  '/features': {title:'기능 선택 | AdLens', description:'데이터 입력, 성과 분석과 진단, 광고 예산 계산기, 캠페인 관리·비교 도구를 선택하세요.', index:true},
  '/input': {title:'광고 KPI·ROAS 계산기 | AdLens', description:'광고비, 노출수, 클릭수, 전환수와 매출로 광고 KPI를 계산하세요. AdLens(애드렌즈)는 무료·비회원 광고 성과 분석 서비스입니다.', index:true},
  '/privacy': {title:'개인정보처리방침 | AdLens', description:'AdLens의 브라우저 데이터 저장, 문의 이메일, 외부 호스팅 처리와 개인정보 권리행사 방법을 안내합니다.', index:true},
  '/dashboard': {title:'광고 성과 분석 | AdLens', description:'입력한 캠페인의 KPI 분석 결과입니다.', index:false},
  '/diagnosis': {title:'목표 ROAS 성과 진단 | AdLens', description:'입력한 광고 성과와 목표를 비교합니다.', index:false},
  '/simulation': {title:'광고 예산 계산기 | AdLens', description:'현재 캠페인의 효율에 따른 광고 예산별 결과를 계산합니다.', index:false},
  '/campaigns': {title:'캠페인 관리 | AdLens', description:'현재 브라우저에 저장한 캠페인을 관리합니다.', index:false},
  '/compare': {title:'캠페인 비교 | AdLens', description:'브라우저에 저장한 두 캠페인의 광고 성과를 비교합니다.', index:false},
};
