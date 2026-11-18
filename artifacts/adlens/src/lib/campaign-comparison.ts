import { calculateExtendedMetrics } from './metrics';
import { channels, events, type CampaignRecord } from './campaign-store';

export const metricDefinitions = [
  ['spend', '광고비', '원'], ['impressions', '노출수', '회'], ['clicks', '클릭수', '회'], ['conversions', '전환수', '건'], ['revenue', '매출', '원'],
  ['ctr', 'CTR', '%'], ['cpc', 'CPC', '원'], ['cvr', 'CVR', '%'], ['cpa', 'CPA', '원'], ['roas', 'ROAS', '%'],
  ['cpm', 'CPM', '원'], ['aov', '객단가 (AOV)', '원'], ['acos', '광고비 비중(ACOS)', '%'],
] as const;
export function difference(a: number | null, b: number | null) {
  const delta = a === null || b === null ? null : b - a;
  return { delta, relative: delta === null || a === null || a === 0 ? null : delta / Math.abs(a) * 100 };
}
export function compareCampaigns(a: CampaignRecord, b: CampaignRecord) {
  if (a.id === b.id) throw new Error('서로 다른 캠페인 2개를 선택하세요.');
  const av = { ...a, ...calculateExtendedMetrics(a) }, bv = { ...b, ...calculateExtendedMetrics(b) };
  return metricDefinitions.map(([key, label, unit]) => ({ key, label, unit, a: av[key], b: bv[key], ...difference(av[key], bv[key]) }));
}
export function comparisonWarnings(a: CampaignRecord, b: CampaignRecord) {
  const warnings = ['광고비·매출의 원화 단위와 전환 집계 기준이 일치하는지 확인하세요.', '입력 수치의 차이이며 원인·통계적 유의성을 확정하지 않습니다. 동일 조건의 추가 비교가 필요합니다.'];
  if (a.conversionEvent !== b.conversionEvent) warnings.push('서로 다른 전환 유형으로 비교 결과 해석에 주의가 필요합니다.');
  if (a.channel !== b.channel) warnings.push('매체·타겟·과금 방식 차이로 단순 우열을 판단하기 어렵습니다.');
  if (!a.startDate || !a.endDate || !b.startDate || !b.endDate || a.startDate !== b.startDate || a.endDate !== b.endDate) warnings.push('기간이 다르거나 정보가 없습니다. 총량의 단순 비교 및 비율의 집행 환경 차이에 주의하세요.');
  return warnings;
}
export const displayValue = (v: number | null, unit = '', signed = false) => v === null ? '—' : `${signed && v > 0 ? '+' : ''}${v.toLocaleString('ko-KR', { maximumFractionDigits: 2 })}${unit}`;
export const campaignPeriod = (r: CampaignRecord) => `${r.startDate ?? '미입력'} ~ ${r.endDate ?? '미입력'}`;
export function comparisonSummary(a: CampaignRecord, b: CampaignRecord) {
  return [`A: ${a.name} (${campaignPeriod(a)}, ${channels[a.channel]}, ${events[a.conversionEvent]})`, `B: ${b.name} (${campaignPeriod(b)}, ${channels[b.channel]}, ${events[b.conversionEvent]})`,
    ...compareCampaigns(a, b).filter(r => ['ctr', 'cpc', 'cvr', 'cpa', 'roas'].includes(r.key)).map(r => `${r.label}: ${displayValue(r.a, r.unit)} → ${displayValue(r.b, r.unit)} / 차이 ${displayValue(r.delta, r.unit === '%' ? '%p' : r.unit, true)} / 상대 변화 ${displayValue(r.relative, '%', true)}`),
    ...comparisonWarnings(a, b)].join('\n');
}
export function csvCell(value: string | number | null) {
  if (value === null) return '';
  if (typeof value === 'number') return String(value);
  const safe = /^[\s\uFEFF]*[=+@-]|^[\t\r\n]/.test(value) ? "'" + value : value;
  return '"' + safe.replace(/"/g, '""') + '"';
}
export function comparisonCsv(a: CampaignRecord, b: CampaignRecord) {
  const rows: (string | number | null)[][] = [
    ['캠페인', 'A', 'B'], ['이름', a.name, b.name], ['기간', campaignPeriod(a), campaignPeriod(b)], ['매체', channels[a.channel], channels[b.channel]], ['전환 유형', events[a.conversionEvent], events[b.conversionEvent]],
    ['지표', 'A', 'B', '차이 (B-A)', '차이 단위', '상대 변화 (%)'],
    ...compareCampaigns(a, b).map(r => [r.label, r.a, r.b, r.delta, r.unit === '%' ? '%p' : r.unit, r.relative]),
    ...comparisonWarnings(a, b).map(w => ['주의', w]),
  ];
  return '\uFEFF' + rows.map(row => row.map(csvCell).join(',')).join('\r\n');
}
export function downloadText(text: string, filename: string, type: string) {
  const url = URL.createObjectURL(new Blob([text], { type }));
  const a = document.createElement('a');
  a.href = url; a.download = filename; document.body.append(a); a.click(); a.remove();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}
