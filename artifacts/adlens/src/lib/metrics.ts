export type CampaignData = { spend: number; impressions: number; clicks: number; conversions: number; revenue: number };
export function calculateMetrics(data: CampaignData) {
  return {
    ctr: data.impressions > 0 ? data.clicks / data.impressions * 100 : null,
    cpc: data.clicks > 0 ? data.spend / data.clicks : null,
    cvr: data.clicks > 0 ? data.conversions / data.clicks * 100 : null,
    cpa: data.conversions > 0 ? data.spend / data.conversions : null,
    roas: data.spend > 0 ? data.revenue / data.spend * 100 : null,
  };
}
export function calculateExtendedMetrics(data: CampaignData) {
  return {
    ...calculateMetrics(data),
    cpm: data.impressions > 0 ? data.spend / data.impressions * 1000 : null,
    rpc: data.clicks > 0 ? data.revenue / data.clicks : null,
    rpm: data.impressions > 0 ? data.revenue / data.impressions * 1000 : null,
    aov: data.conversions > 0 ? data.revenue / data.conversions : null,
    acos: data.revenue > 0 ? data.spend / data.revenue * 100 : null,
    afterAdSpend: data.revenue - data.spend,
  };
}
