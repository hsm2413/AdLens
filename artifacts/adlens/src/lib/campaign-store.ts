import { numericInputError } from './numeric-safety';
import type { CampaignData } from './metrics';

export const STORAGE_KEY = 'adlens_campaigns_v3';
export const channels = { google: 'Google', naver: '네이버', meta: 'Meta', tiktok: 'TikTok', kakao: '카카오', other: '기타' };
export const events = { purchase: '구매', lead: '문의·상담', other: '기타' };
export const fields = ['spend', 'impressions', 'clicks', 'conversions', 'revenue'] as const;
export type CampaignRecord = CampaignData & {
  id: string; name: string; channel: keyof typeof channels; conversionEvent: keyof typeof events;
  startDate: string | null; endDate: string | null; note: string; createdAt: string; updatedAt: string;
};
export type CampaignStore = {
  schemaVersion: 3; selectedCampaignId: string | null; campaigns: CampaignRecord[];
  comparisonIds: string[]; legacyImported: boolean;
};
export const emptyStore = (): CampaignStore => ({ schemaVersion: 3, selectedCampaignId: null, campaigns: [], comparisonIds: [], legacyImported: false });
const object = (v: unknown): v is Record<string, unknown> => v !== null && typeof v === 'object' && !Array.isArray(v);
const date = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v;
const timestamp = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}T/.test(v) && Number.isFinite(Date.parse(v));
export function validateData(v: unknown): asserts v is CampaignData {
  if (!object(v) || fields.some(k => typeof v[k] !== 'number' || !Number.isFinite(v[k]) || numericInputError(String(v[k]), k === 'spend' || k === 'revenue' ? 'money' : 'count'))) throw new Error('숫자는 0 이상, 최대 12자리여야 합니다. 금액은 소수점 2자리까지 입력하세요.');
  if (Number(v.clicks) > Number(v.impressions) || Number(v.conversions) > Number(v.clicks)) throw new Error('클릭수 ≤ 노출수, 전환수 ≤ 클릭수인지 확인하세요.');
}
export function validateRecord(v: unknown): asserts v is CampaignRecord {
  validateData(v);
  const r = v as CampaignRecord;
  if (typeof r.id !== 'string' || !r.id.trim() || r.id.length > 100) throw new Error('캠페인 ID가 올바르지 않습니다.');
  if (typeof r.name !== 'string' || !r.name.trim() || r.name.length > 60) throw new Error('캠페인 이름은 1~60자로 입력하세요.');
  if (!Object.hasOwn(channels, r.channel) || !Object.hasOwn(events, r.conversionEvent)) throw new Error('매체와 전환 유형을 선택하세요.');
  if (typeof r.note !== 'string' || r.note.length > 500) throw new Error('메모는 500자 이하여야 합니다.');
  if ((r.startDate !== null && !date(r.startDate)) || (r.endDate !== null && !date(r.endDate)) || (r.startDate && r.endDate && r.startDate > r.endDate)) throw new Error('시작일과 종료일을 확인하세요.');
  if (!timestamp(r.createdAt) || !timestamp(r.updatedAt)) throw new Error('저장 시각이 올바르지 않습니다.');
}
export function parseStore(raw: string): CampaignStore {
  const v: unknown = JSON.parse(raw);
  if (!object(v) || v.schemaVersion !== 3 || !Array.isArray(v.campaigns) || v.campaigns.length > 10000) throw new Error('지원하지 않는 백업 형식 또는 버전입니다.');
  const ids = new Set<string>();
  for (const r of v.campaigns) {
    validateRecord(r);
    if (ids.has(r.id)) throw new Error('중복 ID가 있는 백업입니다. 가져오기를 취소했습니다.');
    ids.add(r.id);
  }
  if (v.selectedCampaignId !== null && (typeof v.selectedCampaignId !== 'string' || !ids.has(v.selectedCampaignId))) throw new Error('선택된 캠페인 ID가 올바르지 않습니다.');
  const comparisonIds = v.comparisonIds ?? [];
  if (!Array.isArray(comparisonIds) || comparisonIds.length > 2 || new Set(comparisonIds).size !== comparisonIds.length || comparisonIds.some(id => typeof id !== 'string' || !ids.has(id))) throw new Error('비교 선택이 올바르지 않습니다.');
  if (v.legacyImported !== undefined && typeof v.legacyImported !== 'boolean') throw new Error('이전 데이터 가져오기 상태가 올바르지 않습니다.');
  return { schemaVersion: 3, campaigns: v.campaigns as CampaignRecord[], selectedCampaignId: v.selectedCampaignId as string | null, comparisonIds, legacyImported: v.legacyImported === true };
}
export function readStore(storage: Pick<Storage, 'getItem'>) {
  const raw = storage.getItem(STORAGE_KEY);
  return raw === null ? emptyStore() : parseStore(raw);
}
export function writeStore(storage: Pick<Storage, 'setItem'>, store: CampaignStore) {
  const serialized = JSON.stringify(store);
  parseStore(serialized);
  storage.setItem(STORAGE_KEY, serialized);
}
export function upsertCampaign(store: CampaignStore, record: CampaignRecord): CampaignStore {
  validateRecord(record);
  return { ...store, selectedCampaignId: record.id, campaigns: [...store.campaigns.filter(r => r.id !== record.id), record] };
}
export function deleteCampaign(store: CampaignStore, id: string): CampaignStore {
  return { ...store, campaigns: store.campaigns.filter(r => r.id !== id), selectedCampaignId: store.selectedCampaignId === id ? null : store.selectedCampaignId, comparisonIds: store.comparisonIds.filter(value => value !== id) };
}
export function duplicateCampaign(record: CampaignRecord): CampaignRecord {
  const now = new Date().toISOString();
  return { ...record, id: crypto.randomUUID(), name: record.name.slice(0, 56) + ' 복사본', createdAt: now, updatedAt: now };
}
/** A selected ID alone does not establish that the current analysis is its saved data. */
export function analysisCampaign(store: CampaignStore, data: CampaignData | null): CampaignRecord | undefined {
  const selected = store.campaigns.find(r => r.id === store.selectedCampaignId);
  return selected && data && fields.every(k => selected[k] === data[k]) ? selected : undefined;
}

/** Merge backups without deleting unrelated records or overwriting conflicting IDs. */
export function restoreCampaigns(current: CampaignStore, backup: CampaignStore): CampaignStore {
  const campaigns = [...current.campaigns];
  const keys: (keyof CampaignRecord)[] = [...fields, 'name', 'channel', 'conversionEvent', 'startDate', 'endDate', 'note', 'createdAt', 'updatedAt'];
  for (const record of backup.campaigns) {
    const existing = campaigns.find(r => r.id === record.id);
    if (!existing) { campaigns.push(record); continue; }
    if (keys.every(k => existing[k] === record[k])) continue;
    let id: string;
    do { id = crypto.randomUUID(); } while (campaigns.some(r => r.id === id));
    campaigns.push({ ...record, id, name: record.name.slice(0, 54) + ' (복원본)' });
  }
  const restored: CampaignStore = { ...current, campaigns, selectedCampaignId: null, comparisonIds: [], legacyImported: current.legacyImported || backup.legacyImported };
  // Validate the merged store too (including the total record limit).
  return parseStore(JSON.stringify(restored));
}
export function importLegacy(store: CampaignStore, data: CampaignData): CampaignStore {
  if (store.legacyImported || store.campaigns.length) throw new Error('이전 캠페인을 이미 가져왔거나 저장된 캠페인이 있습니다.');
  const now = new Date().toISOString();
  return { ...upsertCampaign(store, { ...data, id: crypto.randomUUID(), name: '이전 캠페인', channel: 'other', conversionEvent: 'other', startDate: null, endDate: null, note: '이전 버전에서 가져왔습니다. 매체와 전환 유형을 확인하세요.', createdAt: now, updatedAt: now }), legacyImported: true };
}
