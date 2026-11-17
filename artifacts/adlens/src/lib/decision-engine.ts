/**
 * AdLens decision engine, v1.1.
 * All conclusions below are deterministic calculations or explicitly labelled experiment hypotheses.
 * No external benchmarks, attribution inference, or generative AI calls.
 */
export type DecisionCampaign = {
  spend: number;
  impressions: number;
  clicks: number;
  conversions: number;
  revenue: number;
};

export type GoalPath = {
  available: boolean;
  value: number | null;
  change: number | null;
  feasible: boolean;
  reason: string;
};

export type DecisionAnalysis = {
  status: 'unavailable' | 'met' | 'gap';
  currentRoas: number | null;
  targetRoas: number;
  revenueRequired: number | null;
  extraRevenue: number | null;
  conversion: GoalPath & { conversions: number | null; extraConversions: number | null };
  cpc: GoalPath;
  averageOrderValue: number | null;
  breakEvenRoas: number | null;
  contributionAfterAds: number | null;
};

function good(n: number): boolean {
  return Number.isFinite(n) && n >= 0;
}

export function analyzeGoal(data: DecisionCampaign, targetRoas: number, marginPercent: number | null = null): DecisionAnalysis {
  const validData = Object.values(data).every(good)
    && data.clicks <= data.impressions && data.conversions <= data.clicks;
  const validTarget = Number.isFinite(targetRoas) && targetRoas > 0 && targetRoas <= 100000;
  const validMargin = marginPercent !== null && Number.isFinite(marginPercent)
    && marginPercent >= 0 && marginPercent <= 100;

  const currentRoas = validData && data.spend > 0 ? data.revenue / data.spend * 100 : null;
  const averageOrderValue = validData && data.conversions > 0 ? data.revenue / data.conversions : null;
  const available = currentRoas !== null && validTarget;
  const revenueRequired = available ? data.spend * targetRoas / 100 : null;
  const extraRevenue = available && revenueRequired !== null ? Math.max(0, revenueRequired - data.revenue) : null;
  const status: DecisionAnalysis['status'] = !available ? 'unavailable' : currentRoas >= targetRoas ? 'met' : 'gap';

  // Fixed spend + fixed clicks + unchanged revenue per conversion.
  const conversionAvailable = available && data.clicks > 0 && averageOrderValue !== null && averageOrderValue > 0;
  const conversions = conversionAvailable && revenueRequired !== null
    ? Math.max(0, Math.ceil((revenueRequired - 1e-9) / averageOrderValue))
    : null;
  const requiredCvr = conversions !== null && data.clicks > 0 ? conversions / data.clicks * 100 : null;
  const conversionFeasible = conversions !== null && conversions <= data.clicks;
  const conversion: DecisionAnalysis['conversion'] = {
    available: conversionAvailable,
    value: requiredCvr,
    change: requiredCvr !== null && data.clicks > 0 ? requiredCvr - data.conversions / data.clicks * 100 : null,
    feasible: conversionFeasible,
    conversions,
    extraConversions: conversions !== null ? Math.max(0, conversions - data.conversions) : null,
    reason: !conversionAvailable
      ? '클릭·전환·매출 데이터가 있어야 전환율 경로를 계산할 수 있어요.'
      : !conversionFeasible
        ? '필요 전환수가 클릭수보다 많아 현재 클릭수만으로는 실현 불가능해요.'
        : '클릭수와 전환당 매출이 유지된다는 가정이에요.',
  };

  // Fixed spend + unchanged conversion rate + unchanged revenue per conversion.
  // ROAS scales inversely with CPC because cheaper clicks produce more clicks at the same spend.
  const currentCpc = validData && data.clicks > 0 ? data.spend / data.clicks : null;
  const cpcAvailable = available && currentCpc !== null && currentCpc > 0 && data.revenue > 0;
  const requiredCpc = cpcAvailable && currentRoas !== null ? currentCpc * currentRoas / targetRoas : null;
  const cpc: DecisionAnalysis['cpc'] = {
    available: cpcAvailable,
    value: requiredCpc,
    change: requiredCpc !== null && currentCpc !== null ? (requiredCpc / currentCpc - 1) * 100 : null,
    feasible: cpcAvailable,
    reason: cpcAvailable
      ? '광고비·전환율·전환당 매출이 유지된다는 가정이에요.'
      : '클릭과 매출 데이터가 있어야 CPC 경로를 계산할 수 있어요.',
  };

  // Optional margin is *before ad spend* and excludes fixed overhead. It is not net profit.
  const breakEvenRoas = validMargin && marginPercent !== null && marginPercent > 0 ? 10000 / marginPercent : null;
  const contributionAfterAds = validMargin && validData && marginPercent !== null
    ? data.revenue * marginPercent / 100 - data.spend : null;

  return {
    status, currentRoas, targetRoas, revenueRequired, extraRevenue,
    conversion, cpc, averageOrderValue, breakEvenRoas, contributionAfterAds,
  };
}

export function decisionSummary(analysis: DecisionAnalysis): string {
  if (analysis.status === 'unavailable') return '목표를 비교하려면 광고비와 유효한 목표 ROAS가 필요해요.';
  if (analysis.status === 'met') return '설정한 ROAS 목표를 달성했어요. 다음 단계는 성과 유지 여부 확인이에요.';
  return '목표에 도달하려면 전환율을 높이거나 클릭당 비용을 낮추는 경로를 검토할 수 있어요.';
}

export type MediaChannel = 'google' | 'naver' | 'meta' | 'tiktok' | 'kakao' | 'search' | 'display' | 'other';
export type ConversionEvent = 'purchase' | 'lead' | 'other';
export type ExperimentLever = 'conversion' | 'cpc';
export type ExperimentPlan = {
  name: string;
  hypothesis: string;
  a: string;
  b: string;
  evidence: string;
};

/** Actionable but NON-CAUSAL experiment hypotheses, tailored to user-selected channel. */
export function buildExperimentIdea(channel: MediaChannel, conversionEvent: ConversionEvent, lever: ExperimentLever): ExperimentPlan {
  const action = conversionEvent === 'purchase' ? '구매 CTA' : conversionEvent === 'lead' ? '문의·상담 CTA' : '전환 CTA';
  if (lever === 'conversion') {
    if (channel === 'google') return {
      name: 'Google 광고-랜딩페이지 메시지 일치 테스트',
      hypothesis: `Google 광고의 주요 메시지와 랜딩 첫 화면의 ${action}를 맞추면 CVR에 차이가 생기는지 확인합니다.`,
      a: '현재 Google 광고 연결 랜딩 유지',
      b: `광고의 주요 혜택을 랜딩 첫 문구와 ${action}에 반영`,
      evidence: '광고 유형·소재별 성과를 확인하기 전까지 개선 효과는 가설입니다.',
    };
    if (channel === 'tiktok') return {
      name: 'TikTok 영상 메시지 → 랜딩 연결 테스트',
      hypothesis: `영상 첫 장면의 핵심 메시지를 랜딩 첫 화면과 ${action}에 연결하면 CVR이 달라지는지 확인합니다.`,
      a: '기존 TikTok 영상·랜딩 연결 유지',
      b: `영상의 첫 메시지를 랜딩 헤드라인과 ${action}에 일치시키기`,
      evidence: '영상별 시청·클릭·전환 데이터를 추가로 확인해야 합니다.',
    };
    if (channel === 'kakao') return {
      name: '카카오 광고-랜딩페이지 메시지 일치 테스트',
      hypothesis: `카카오 광고의 혜택 문구를 랜딩 첫 화면의 ${action}에 반영하면 CVR이 달라지는지 확인합니다.`,
      a: '기존 카카오 광고 랜딩 유지',
      b: `광고의 대표 혜택을 랜딩 첫 문구와 ${action}에 반영`,
      evidence: '광고 유형·지면별 성과를 확인하기 전에는 원인을 특정할 수 없습니다.',
    };
    if (channel === 'search' || channel === 'naver') return {
      name: '네이버 검색 의도 → 랜딩 일치도 테스트',
      hypothesis: `검색어의 핵심 의도와 랜딩 첫 화면의 ${action}를 맞추면 CVR이 달라지는지 확인합니다.`,
      a: '현재 검색광고 연결 랜딩 유지',
      b: `광고그룹의 대표 검색 의도를 랜딩 첫 문구와 ${action}에 반영`,
      evidence: '검색어별·랜딩별 데이터가 없어 문제의 실제 원인은 아직 확인되지 않았습니다.',
    };
    if (channel === 'meta') return {
      name: 'Meta 소재 → 랜딩 첫 화면 연결 실험',
      hypothesis: `소재의 첫 메시지를 랜딩 첫 화면과 ${action}에 연결하면 CVR에 차이가 생기는지 확인합니다.`,
      a: '현재 소재에서 연결되는 랜딩 유지',
      b: `소재의 핵심 혜택을 랜딩 첫 화면과 ${action}에 그대로 반영`,
      evidence: '소재별·랜딩별 수치를 보유하지 않아 실험 효과는 가설입니다.',
    };
    if (channel === 'display') return {
      name: '배너 제안 → 광고-랜딩페이지 메시지 일치 테스트',
      hypothesis: `디스플레이 배너의 혜택 표현을 랜딩 첫 화면과 ${action}에 재사용하면 CVR에 차이가 나는지 검증합니다.`,
      a: '현재 배너 연결 랜딩 유지',
      b: `배너의 핵심 가치 제안을 랜딩 헤드라인과 ${action}에 반영`,
      evidence: '지면별·랜딩별 전환 데이터가 없으므로 원인을 특정하지 않습니다.',
    };
    return {
      name: '광고-랜딩페이지 메시지 일치 테스트',
      hypothesis: `광고에서 강조한 혜택을 랜딩 첫 화면의 ${action}에도 연결하면 CVR에 변화가 있는지 확인합니다.`,
      a: '현재 랜딩 첫 화면 그대로 유지',
      b: `광고 소재의 핵심 혜택·${action}를 랜딩 첫 화면에 동일하게 배치`,
      evidence: '랜딩페이지 데이터가 없어 개선 가능성은 아직 가설입니다.',
    };
  }
  if (channel === 'google') return {
    name: 'Google 광고 메시지 비교 테스트',
    hypothesis: '광고 유형과 타겟 조건을 동일하게 유지하고 주요 광고 메시지 하나를 바꾸면 CPC에 차이가 생기는지 확인합니다.',
    a: '기존 Google 광고 소재·타겟 조건 유지',
    b: '같은 타겟 조건에서 주요 광고 메시지 하나 변경',
    evidence: '광고 유형·소재별 세부 데이터 없이 CPC 원인을 단정할 수 없습니다.',
  };
  if (channel === 'tiktok') return {
    name: 'TikTok 영상 후킹 메시지 테스트',
    hypothesis: '타겟·예산·랜딩을 유지하고 영상 첫 장면만 바꾸면 CPC에 차이가 생기는지 확인합니다.',
    a: '기존 TikTok 영상과 타겟 조건 유지',
    b: '영상 첫 3초의 후킹 메시지 한 가지 변경',
    evidence: '동일 조건의 영상별 성과를 비교해야 합니다.',
  };
  if (channel === 'kakao') return {
    name: '카카오 광고 소재 문구 테스트',
    hypothesis: '광고 유형·지면·타겟 조건을 동일하게 유지한 채 소재 문구 하나만 바꾸면 CPC가 달라지는지 확인합니다.',
    a: '기존 카카오 광고 소재와 지면·타겟 조건 유지',
    b: '소재 혜택 문구 한 가지 변경',
    evidence: '소재·지면별 세부 데이터를 확인하기 전에는 원인을 특정하지 않습니다.',
  };
  if (channel === 'search' || channel === 'naver') return {
    name: '네이버 검색광고 광고문구 테스트',
    hypothesis: '같은 키워드·입찰 조건에서 광고 문구의 가치 제안 하나를 바꾸면 CPC와 클릭 품질에 변화가 있는지 확인합니다.',
    a: '기존 검색 키워드·광고문구·입찰 조건 유지',
    b: '같은 키워드·입찰 조건에서 광고 제목의 혜택 표현 한 가지 변경',
    evidence: '검색어·광고그룹별 성과가 없어 CPC 변화 원인은 아직 확인되지 않았습니다.',
  };
  if (channel === 'meta') return {
    name: 'Meta 소재 후킹 실험',
    hypothesis: '타겟·예산·랜딩을 같게 두고 소재 첫 메시지만 바꾸면 CPC에 차이가 생기는지 확인합니다.',
    a: '기존 소재와 타겟 조건 유지',
    b: '같은 타겟 조건에서 소재 첫 이미지 또는 후킹 문구 하나만 변경',
    evidence: '소재별 성과 없이 개선 효과를 단정할 수 없습니다.',
  };
  if (channel === 'display') return {
    name: '디스플레이 배너 메시지 실험',
    hypothesis: '같은 지면·타겟 조건에서 배너의 가치 제안 문구만 바꾸면 CPC가 달라지는지 검증합니다.',
    a: '현재 배너와 지면·타겟 유지',
    b: '같은 지면·타겟에서 배너 첫 문구 한 가지 교체',
    evidence: '지면·소재별 성과가 없으므로 원인은 가설입니다.',
  };
  return {
    name: '광고 소재 클릭 비용 실험',
    hypothesis: '소재 메시지 한 가지를 바꿔 클릭당 비용을 낮출 수 있는지 확인합니다.',
    a: '현재 소재·타겟팅 조합 유지',
    b: '타겟 조건은 유지하고 소재의 첫 메시지 한 가지를 변경',
    evidence: '소재별·타겟별 성과 데이터가 없어 개선 가능성은 아직 가설입니다.',
  };
}
