import { useEffect, useState, type FormEvent } from 'react';
import { Link, useLocation } from 'wouter';
import { calculateExtendedMetrics, type CampaignData } from '../lib/metrics';
import { numericInputError } from '../lib/numeric-safety';
import { channels, events, fields, emptyStore, readStore, writeStore, parseStore, validateData, upsertCampaign, deleteCampaign, duplicateCampaign, importLegacy, analysisCampaign, restoreCampaigns, STORAGE_KEY, type CampaignRecord, type CampaignStore } from '../lib/campaign-store';
import { campaignPeriod, compareCampaigns, comparisonWarnings, comparisonSummary, comparisonCsv, displayValue, downloadText } from '../lib/campaign-comparison';

type Draft = Record<keyof CampaignData, string>;
type Props = { draft: Draft; campaign: CampaignData | null; setDraft: (draft: Draft) => void; setCampaign: (data: CampaignData) => void; setSimulationBudget: (value: string) => void };
const button = 'min-h-11 rounded-lg border border-primary/25 bg-white px-3 py-2 text-sm font-semibold text-primary hover:bg-primary/5 disabled:opacity-40';
const input = 'min-h-11 w-full min-w-0 rounded-lg border border-input bg-white px-3 py-2 text-sm';
const message = (e: unknown) => e instanceof Error ? e.message : '작업을 완료하지 못했습니다.';

function SaveForm({ record, save, cancel }: { record?: CampaignRecord; save: (meta: Pick<CampaignRecord, 'name' | 'channel' | 'conversionEvent' | 'startDate' | 'endDate' | 'note'>) => void; cancel: () => void }) {
  const [name, setName] = useState(record?.name ?? '');
  const [channel, setChannel] = useState<CampaignRecord['channel']>(record?.channel ?? 'google');
  const [conversionEvent, setEvent] = useState<CampaignRecord['conversionEvent']>(record?.conversionEvent ?? 'purchase');
  const [startDate, setStart] = useState(record?.startDate ?? '');
  const [endDate, setEnd] = useState(record?.endDate ?? '');
  const [note, setNote] = useState(record?.note ?? '');
  const submit = (e: FormEvent) => { e.preventDefault(); save({ name: name.trim(), channel, conversionEvent, startDate: startDate || null, endDate: endDate || null, note }); };
  return <form onSubmit={submit} className="mt-4 grid gap-4 rounded-xl border border-border p-4 sm:grid-cols-2" aria-label="캠페인 저장 정보">
    <label>캠페인 이름<input className={input} value={name} maxLength={60} required onChange={e => setName(e.target.value)} /></label>
    <label>광고 매체<select className={input} value={channel} onChange={e => setChannel(e.target.value as typeof channel)}>{Object.entries(channels).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
    <label>전환 유형<select className={input} value={conversionEvent} onChange={e => setEvent(e.target.value as typeof conversionEvent)}>{Object.entries(events).map(([v, label]) => <option key={v} value={v}>{label}</option>)}</select></label>
    <div className="grid grid-cols-2 gap-2"><label>시작일<input className={input} type="date" value={startDate} onChange={e => setStart(e.target.value)} /></label><label>종료일<input className={input} type="date" value={endDate} onChange={e => setEnd(e.target.value)} /></label></div>
    <label className="sm:col-span-2">캠페인 메모<textarea className={input} value={note} maxLength={500} onChange={e => setNote(e.target.value)} /><span className="text-xs text-muted-foreground">개인정보나 비밀 키를 입력하지 마세요. 최대 500자.</span></label>
    <p className="text-xs sm:col-span-2">{record ? '아래 숫자 입력과 저장 정보를 확인한 후 명시적으로 업데이트하세요.' : '데이터 입력 화면에서는 현재 입력값, 성과 분석 화면에서는 계산된 값을 저장합니다.'}</p>
    <div className="flex flex-wrap gap-2 sm:col-span-2"><button className={button} type="submit">{record ? '저장된 캠페인 업데이트' : '캠페인 저장'}</button><button className={button} type="button" onClick={cancel}>취소</button></div>
  </form>;
}

function Comparison({ store, commit, report }: { store: CampaignStore; commit: (next: CampaignStore) => boolean; report: (text: string) => void }) {
  const [a, b] = store.comparisonIds.map(id => store.campaigns.find(r => r.id === id));
  const ready = a && b && a.id !== b.id;
  if (store.campaigns.length < 2) return <p className="py-6">서로 다른 캠페인을 2개 이상 저장하면 비교할 수 있습니다. <Link href="/input">데이터 입력하기</Link></p>;
  function select(index: number, id: string) {
    const ids = [...store.comparisonIds];
    if (ids[1 - index] === id) { report('서로 다른 캠페인 2개를 선택하세요.'); return; }
    // Select A first so the persisted array never contains an empty ID.
    if (index === 1 && !ids[0]) { report('기준 A를 먼저 선택하세요.'); return; }
    ids[index] = id; commit({ ...store, comparisonIds: ids });
  }
  return <section className="mt-5 space-y-5">
    <div className="grid gap-3 sm:grid-cols-2">{[0, 1].map(i => <label key={i}>{i === 0 ? '비교 기준 A' : '비교 대상 B'}<select className={input} value={store.comparisonIds[i] ?? ''} onChange={e => select(i, e.target.value)}><option value="" disabled>캠페인 선택</option>{store.campaigns.map(r => <option key={r.id} value={r.id} disabled={store.comparisonIds[1-i] === r.id}>{r.name}</option>)}</select></label>)}</div>
    {ready && <>
      <div className="rounded-xl bg-primary/5 p-4 text-sm"><p className="break-all">A: {a.name} · {campaignPeriod(a)} · {channels[a.channel]} · {events[a.conversionEvent]}</p><p className="break-all">B: {b.name} · {campaignPeriod(b)} · {channels[b.channel]} · {events[b.conversionEvent]}</p><ul className="mt-3 list-disc space-y-1 pl-5">{comparisonWarnings(a, b).map(w => <li key={w}>{w}</li>)}</ul></div>
      <div className="grid grid-cols-2 gap-3 lg:grid-cols-4">{compareCampaigns(a, b).filter(r => ['cpc', 'cvr', 'cpa', 'roas'].includes(r.key)).map(r => <div key={r.key} className="min-w-0 rounded-xl border border-border p-4"><h2 className="font-bold">{r.label}</h2><p className="mt-2 break-all text-sm">A {displayValue(r.a, r.unit)}<br/>B {displayValue(r.b, r.unit)}</p><p className="mt-2 break-all font-bold text-primary">{displayValue(r.delta, r.unit === '%' ? '%p' : r.unit, true)}</p><p className="mt-2 text-xs text-muted-foreground">{['cpc','cpa'].includes(r.key) ? '낮을수록 비용 효율에 유리' : '높을수록 비율상 유리'} · 조건 확인 필요</p></div>)}</div>
      <div className="overflow-x-auto rounded-xl border border-border" tabIndex={0} role="region" aria-label="KPI 비교표 가로 스크롤"><table className="w-full min-w-[640px] text-left text-sm"><caption className="p-3 text-left">변화량은 B−A, 상대 변화는 (B−A)/|A|입니다. 기준 0 또는 계산 불가는 —로 표시합니다.</caption><thead><tr>{['지표', 'A', 'B', '차이', '상대 변화'].map(t => <th className="p-3" key={t} scope="col">{t}</th>)}</tr></thead><tbody>{compareCampaigns(a, b).map(r => <tr key={r.key} className="border-t border-border"><th scope="row" className="p-3">{r.label}</th><td className="p-3">{displayValue(r.a, r.unit)}</td><td className="p-3">{displayValue(r.b, r.unit)}</td><td className="p-3">{displayValue(r.delta, r.unit === '%' ? '%p' : r.unit, true)}</td><td className="p-3">{displayValue(r.relative, '%', true)}</td></tr>)}</tbody></table></div>
      <div className="flex flex-wrap gap-2"><button className={button} onClick={async () => { try { await navigator.clipboard.writeText(comparisonSummary(a, b)); report('비교 요약을 복사했습니다.'); } catch { report('클립보드 복사에 실패했습니다. 브라우저 권한을 확인하거나 CSV를 다운로드하세요.'); } }}>비교 요약 복사</button><button className={button} onClick={() => downloadText(comparisonCsv(a, b), 'AdLens_comparison.csv', 'text/csv;charset=utf-8')}>비교 CSV 다운로드</button></div>
    </>}
  </section>;
}

export function CampaignWorkspace({ draft, campaign, setDraft, setCampaign, setSimulationBudget }: Props) {
  const [location, navigate] = useLocation();
  const [initial] = useState(() => { try { return { store: readStore(window.localStorage), error: '' }; } catch { return { store: emptyStore(), error: '저장 데이터를 읽지 못했습니다. 원본은 보존했습니다. 유효한 JSON 백업을 복원하거나 브라우저 저장 권한을 확인하세요.' }; } });
  const [store, setStore] = useState(initial.store);
  const [blocked, setBlocked] = useState(Boolean(initial.error));
  const [notice, report] = useState(initial.error);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [showSave, setShowSave] = useState(false);
  const [search, setSearch] = useState('');
  const [filter, setFilter] = useState('');
  // Preserve the original single campaign as the optional import source.
  const [legacy] = useState(campaign);
  const selected = store.campaigns.find(r => r.id === store.selectedCampaignId);
  const active = analysisCampaign(store, campaign);
  const draftMatches = selected && fields.every(k => draft[k].trim() !== '' && !numericInputError(draft[k], k === 'spend' || k === 'revenue' ? 'money' : 'count') && Number(draft[k]) === selected[k]);
  const editing = store.campaigns.find(r => r.id === editingId);
  useEffect(() => {
    const changed = (e: StorageEvent) => {
      if (e.key === STORAGE_KEY || e.key === null) {
        setBlocked(true); report('다른 탭에서 저장소가 변경됐습니다. 현재 입력을 확인하고 새로고침한 뒤 다시 저장하세요.');
      }
    };
    window.addEventListener('storage', changed);
    return () => window.removeEventListener('storage', changed);
  }, []);
  function commit(next: CampaignStore, restore = false) {
    if (blocked && !restore) { report('저장소를 확인할 수 없어 변경하지 않았습니다. 새로고침하거나 유효한 백업을 복원하세요.'); return false; }
    try { writeStore(window.localStorage, next); setStore(next); setBlocked(false); return true; }
    catch (e) { report(`저장하지 못했습니다. 기존 데이터는 유지됩니다. ${message(e)}`); return false; }
  }
  function load(r: CampaignRecord, edit = false) {
    if (!commit({ ...store, selectedCampaignId: r.id })) return;
    setDraft(Object.fromEntries(fields.map(k => [k, String(r[k])])) as Draft);
    setCampaign(r); setSimulationBudget(String(r.spend));
    setEditingId(edit ? r.id : null); setShowSave(edit); report(''); navigate(edit ? '/input' : '/dashboard');
  }
  function save(meta: Pick<CampaignRecord, 'name' | 'channel' | 'conversionEvent' | 'startDate' | 'endDate' | 'note'>) {
    try {
      if (editingId && !editing) throw new Error('수정할 캠페인이 없습니다.');
      if (location === '/input' && fields.some(k => !draft[k].trim())) throw new Error('5개 숫자 항목을 모두 입력하세요.');
      const data = location === '/input' ? Object.fromEntries(fields.map(k => [k, Number(draft[k])])) as CampaignData : campaign;
      validateData(data);
      // Validate the raw input too, before Number() can accept exponent notation.
      if (location === '/input' && fields.some(k => numericInputError(draft[k], k === 'spend' || k === 'revenue' ? 'money' : 'count'))) throw new Error('숫자 입력 형식과 12자리 제한을 확인하세요.');
      const now = new Date().toISOString();
      const r: CampaignRecord = { ...data, ...meta, id: editing?.id ?? crypto.randomUUID(), createdAt: editing?.createdAt ?? now, updatedAt: now };
      if (commit(upsertCampaign(store, r))) { setCampaign(data); setEditingId(null); setShowSave(false); report('캠페인을 저장했습니다.'); }
    } catch (e) { report(message(e)); }
  }
  function addComparison(id: string) {
    if (store.comparisonIds.includes(id)) { report('이미 비교 대상으로 선택한 캠페인입니다.'); return; }
    if (store.comparisonIds.length >= 2) { report('비교 대상은 2개까지 선택할 수 있습니다. 비교 페이지에서 변경하거나 선택을 초기화하세요.'); return; }
    if (commit({ ...store, comparisonIds: [...store.comparisonIds, id] })) report('비교 대상으로 선택했습니다.');
  }
  const manage = location === '/campaigns', compare = location === '/compare';
  const canSave = location === '/input' || location === '/dashboard';
  return <div className="mx-auto max-w-7xl px-5 pt-5 lg:px-8" data-testid="campaign-workspace">
    <div className="flex flex-wrap items-center gap-2">{location === '/' && <Link className={button} href="/campaigns">저장된 캠페인 보기 ({store.campaigns.length})</Link>}
      {canSave && <button className={button} onClick={() => { setEditingId(null); setShowSave(!showSave); }}>{showSave ? '저장 정보 닫기' : '캠페인으로 저장'}</button>}
      {location === '/dashboard' && <button className={button} disabled={!active} onClick={() => { if (active) addComparison(active.id); }}>현재 분석 캠페인을 비교에 추가</button>}
    </div>
    {(campaign || selected) && <p data-testid="analysis-selection" className="mt-3 break-all text-sm">{active ? <>현재 분석: <strong>{active.name}</strong> 저장본과 일치합니다.</> : <>현재 분석은 저장 캠페인과 연결되지 않은 미저장 데이터입니다. 비교하려면 먼저 캠페인으로 저장하거나 저장된 캠페인을 열어 주세요.{selected && <> 이전 선택: <strong>{selected.name}</strong> (현재 분석과 다름).</>}</>}{location === '/input' && selected && !draftMatches && <> 입력값이 <strong>{selected.name}</strong> 저장본과 다릅니다. 명시적으로 업데이트하기 전까지 기존 저장본은 유지됩니다.</>}</p>}
    {notice && <p role="status" className="mt-3 rounded-lg border border-primary/25 bg-primary/5 p-3 text-sm">{notice}</p>}
    {canSave && showSave && <SaveForm key={editingId ?? 'new'} record={editing} save={save} cancel={() => { setShowSave(false); setEditingId(null); }} />}
    {manage && <section className="py-6"><h1 className="text-2xl font-bold">캠페인 관리</h1><p className="my-3 text-sm text-muted-foreground">데이터는 같은 기기·브라우저에만 저장되며 클라우드에 동기화되지 않습니다. 브라우저 데이터 삭제 시 소실될 수 있으니 JSON으로 백업하세요.</p>
      <div className="flex flex-wrap gap-2"><button className={button} disabled={blocked} onClick={() => downloadText(JSON.stringify(store, null, 2), 'AdLens_campaigns_backup.json', 'application/json')}>백업 내보내기(JSON)</button><label className={button}>백업 가져오기(JSON)<input className="mt-2 block max-w-full text-xs" type="file" accept=".json,application/json" aria-label="백업 파일" onChange={async e => {
        const file = e.target.files?.[0]; e.target.value = ''; if (!file) return;
        try { if (file.size > 10 * 1024 * 1024) throw new Error('백업은 10MB 이하 파일만 지원합니다.'); const next = parseStore(await file.text());
          const restored = restoreCampaigns(store, next);
          if (!window.confirm(`백업 ${next.campaigns.length}개를 기존 목록에 병합할까요? 기존 캠페인은 유지하고 ID가 같지만 내용이 다르면 별도 복원본으로 추가합니다. 분석·비교 연결은 해제하며 현재 분석값과 V1.2 데이터는 보존합니다.`)) { report('백업 복원을 취소했습니다. 목록과 현재 분석은 변경하지 않았습니다.'); return; }
          if (commit(restored, true)) { setEditingId(null); setShowSave(false); report('백업을 복원했습니다. 기존 캠페인과 현재 분석값은 유지했습니다. 분석 선택을 해제했으므로 복원된 캠페인을 명시적으로 열어 분석하세요.'); }
        } catch (error) { report(`백업 복원에 실패했습니다. 목록과 현재 분석은 변경하지 않았습니다. ${message(error)}`); }
      }} /></label></div>
      {legacy && !store.legacyImported && store.campaigns.length === 0 && <button className={`${button} mt-3`} onClick={() => { try { if (commit(importLegacy(store, legacy))) report('이전 캠페인을 가져왔습니다. 원래 데이터는 유지됩니다.'); } catch (e) { report(message(e)); } }}>이전 캠페인 가져오기</button>}
      <div className="my-5 grid gap-3 sm:grid-cols-2"><label>이름 검색<input className={input} type="search" value={search} onChange={e => setSearch(e.target.value)} /></label><label>매체 필터<select className={input} value={filter} onChange={e => setFilter(e.target.value)}><option value="">모든 매체</option>{Object.entries(channels).map(([v,l]) => <option key={v} value={v}>{l}</option>)}</select></label></div>
      <p className="mb-3 text-xs text-muted-foreground">최신 수정순 · 비교 선택 {store.comparisonIds.length}/2 <button className={button} onClick={() => commit({ ...store, comparisonIds: [] })}>비교 선택 초기화</button></p>
      <div className="grid gap-4 md:grid-cols-2">{store.campaigns.filter(r => r.name.toLocaleLowerCase().includes(search.toLocaleLowerCase()) && (!filter || r.channel === filter)).sort((a,b) => b.updatedAt.localeCompare(a.updatedAt)).map(r => {
        const metrics = calculateExtendedMetrics(r);
        return <article key={r.id} className="min-w-0 rounded-2xl border border-border bg-white p-5"><h2 className="break-all text-lg font-bold">{r.name}</h2><p className="mt-2 text-sm">{channels[r.channel]} · {events[r.conversionEvent]}<br/>{campaignPeriod(r)}</p><p className="my-3 break-all text-sm">광고비 {displayValue(r.spend, '원')} · ROAS {displayValue(metrics.roas, '%')} · CPA {displayValue(metrics.cpa, '원')}</p><p className="mb-3 text-xs text-muted-foreground">최종 수정: {new Date(r.updatedAt).toLocaleString('ko-KR')}</p>{r.note && <p className="mb-3 whitespace-pre-wrap break-all text-sm">{r.note}</p>}<div className="flex flex-wrap gap-2"><button className={button} onClick={() => load(r)}>열기</button><button className={button} onClick={() => addComparison(r.id)} disabled={store.comparisonIds.includes(r.id)}>비교 선택</button><button className={button} onClick={() => load(r, true)}>수정</button><button className={button} onClick={() => { if (commit({ ...store, campaigns: [...store.campaigns, duplicateCampaign(r)] })) report('캠페인을 복제했습니다.'); }}>복제</button><button className={button} onClick={() => { if (window.confirm(`“${r.name}” 캠페인을 삭제할까요?`) && commit(deleteCampaign(store, r.id))) report('캠페인을 삭제했습니다. 현재 분석값과 이전 V1.2 데이터는 유지됩니다.'); }}>삭제</button></div></article>;
      })}</div>{store.campaigns.length === 0 && <p className="py-6">저장된 캠페인이 없습니다. <Link href="/input">데이터 입력</Link>에서 캠페인을 저장하세요.</p>}
    </section>}
    {compare && <section className="py-6"><h1 className="text-2xl font-bold">캠페인 성과 비교</h1><Comparison store={store} commit={commit} report={report} /></section>}
  </div>;
}
