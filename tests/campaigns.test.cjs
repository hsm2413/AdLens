const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
require.extensions['.ts'] = (mod, file) => mod._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText, file);
const { calculateExtendedMetrics } = require('../artifacts/adlens/src/lib/metrics.ts');
const { emptyStore, validateRecord, parseStore, upsertCampaign, deleteCampaign, duplicateCampaign, importLegacy, readStore, writeStore, STORAGE_KEY } = require('../artifacts/adlens/src/lib/campaign-store.ts');
const { compareCampaigns, difference, comparisonWarnings, comparisonCsv, comparisonSummary, csvCell } = require('../artifacts/adlens/src/lib/campaign-comparison.ts');
const { analysisCampaign, restoreCampaigns } = require('../artifacts/adlens/src/lib/campaign-store.ts');
const a = { id: 'a', name: '캠페인 A', channel: 'google', conversionEvent: 'purchase', startDate: '2026-11-01', endDate: '2026-11-07', note: '', spend: 500000, impressions: 100000, clicks: 2500, conversions: 100, revenue: 2000000, createdAt: '2026-11-18T00:00:00Z', updatedAt: '2026-11-18T00:00:00Z' };
const b = { ...a, id: 'b', name: '캠페인 B', conversions: 125, revenue: 2500000 };
let passed = 0;
function check(name, fn) { fn(); passed++; console.log('PASS', name); }
check('all original KPI formulas', () => assert.deepEqual(calculateExtendedMetrics(a), { ctr: 2.5, cpc: 200, cvr: 4, cpa: 5000, roas: 400, cpm: 5000, rpc: 800, rpm: 20000, aov: 20000, acos: 25, afterAdSpend: 1500000 }));
check('spec comparison examples and unrounded arithmetic', () => {
  const rows = Object.fromEntries(compareCampaigns(a,b).map(r => [r.key,r]));
  assert.equal(rows.ctr.delta, 0); assert.equal(rows.cpc.delta, 0);
  assert.equal(rows.cvr.delta, 1); assert.equal(rows.cvr.relative, 25);
  assert.equal(rows.cpa.delta, -1000); assert.equal(rows.cpa.relative, -20);
  assert.equal(rows.roas.delta, 100); assert.equal(rows.roas.relative, 25);
  assert.equal(difference(1/3, 2/3).relative, 100);
});
check('zero baselines and undefined values never claim 100 percent', () => {
  assert.deepEqual(difference(0, 10), { delta: 10, relative: null });
  assert.deepEqual(difference(null, 10), { delta: null, relative: null });
  const zero = { ...a, spend: 0, impressions: 0, clicks: 0, conversions: 0, revenue: 0 };
  for (const value of Object.values(calculateExtendedMetrics(zero))) assert.ok(value === null || Number.isFinite(value));
  assert.equal(calculateExtendedMetrics(zero).roas, null);
});
check('identical campaign rejected', () => assert.throws(() => compareCampaigns(a,a)));
check('save, load, edit without mutation, delete, duplicate and selection cleanup', () => {
  const first = upsertCampaign(emptyStore(), a);
  const changed = upsertCampaign(first, { ...a, name: '수정' });
  assert.equal(first.campaigns[0].name, a.name); assert.equal(changed.campaigns.length,1);
  assert.equal(changed.campaigns[0].name,'수정');
  const copy = duplicateCampaign(a); assert.notEqual(copy.id, a.id); assert.ok(copy.name.endsWith('복사본'));
  const both = { ...upsertCampaign(first,b), comparisonIds: ['a','b'] };
  assert.deepEqual(parseStore(JSON.stringify(both)),both);
  const removed = deleteCampaign(both,'b'); assert.equal(removed.selectedCampaignId,null); assert.deepEqual(removed.comparisonIds,['a']);
});
check('legacy import is optional, single-use and preserves input', () => {
  const store = emptyStore(), original = JSON.stringify(a);
  const imported = importLegacy(store,a);
  assert.equal(store.campaigns.length,0); assert.equal(imported.campaigns.length,1);
  assert.throws(() => importLegacy(imported,a));
  assert.throws(() => importLegacy(deleteCampaign(imported, imported.campaigns[0].id),a));
  assert.equal(JSON.stringify(a),original);
});
for (const [label, change] of Object.entries({ blank: { name: ' ' }, longName: { name: 'x'.repeat(61) }, longNote: { note: 'x'.repeat(501) }, badChannel: { channel: '__proto__' }, badEvent: { conversionEvent: 'invalid' }, badDate: { startDate: '2026-02-30' }, backwards: { startDate: '2026-12-01' }, negative: { spend: -1 }, limit: { spend: 1e12 }, precision: { spend: 1.001 }, fractionalCount: { clicks: 1.5 }, clicks: { clicks: 100001 }, conversions: { conversions: 2501 }, nan: { spend: NaN }, infinity: { spend: Infinity } })) {
  check(`invalid record rejected: ${label}`, () => assert.throws(() => validateRecord({ ...a, ...change })));
}
check('maximum and decimal amounts accepted', () => { validateRecord({ ...a, spend: 999999999999 }); validateRecord({ ...a, spend: 12345.67 }); });
check('invalid backups rejected atomically', () => {
  const good = upsertCampaign(emptyStore(),a);
  for (const raw of ['{broken', 'null', JSON.stringify({...good,schemaVersion:2}), JSON.stringify({...good,campaigns:[a,a]}), JSON.stringify({...good,campaigns:[a,{...b,revenue:-1}]}), JSON.stringify({...good,selectedCampaignId:'missing'}), JSON.stringify({...good,comparisonIds:['a','a']})]) assert.throws(() => parseStore(raw));
  assert.equal(good.campaigns.length,1);
});
check('storage failures surface; existing keys not touched', () => {
  const writes = [], good = upsertCampaign(emptyStore(),a);
  writeStore({ setItem: (key,value) => writes.push([key,value]) }, good);
  assert.equal(writes[0][0],STORAGE_KEY); assert.equal(writes.length,1);
  assert.throws(() => writeStore({ setItem() { throw new Error('quota'); } },good),/quota/);
  assert.throws(() => readStore({ getItem() { throw new Error('denied'); } }),/denied/);
  assert.throws(() => readStore({ getItem: () => '{bad' }));
  assert.deepEqual(readStore({ getItem: () => null }),emptyStore());
});
check('all comparability warnings', () => assert.equal(comparisonWarnings(a,{...b,channel:'meta',conversionEvent:'lead',startDate:null}).length,5));
check('CSV BOM, numeric values, escaping and formula prevention', () => {
  const csv = comparisonCsv({...a,name:'=SUM(1,2)'},{...b,name:'한글 "이름"\n다음'});
  assert.ok(csv.startsWith('\uFEFF')); assert.ok(csv.includes("'=SUM(1,2)")); assert.ok(csv.includes('""이름""'));
  assert.ok(csv.includes('"CVR",4,5,1,"%p",25')); assert.ok(csv.includes('"CPA",5000,4000,-1000,"원",-20'));
  for (const s of ['=x','+x','-x','@x','  =x','\ttext','\ntext']) assert.ok(csvCell(s).startsWith('"\''));
  assert.equal(csvCell(-1000),'-1000'); assert.equal(csvCell(null),'');
});
check('summary includes names, periods, five KPIs and warnings', () => {
  const summary = comparisonSummary(a,b);
  for (const text of ['캠페인 A','캠페인 B','2026-11-01','CTR','CPC','CVR','CPA','ROAS','+100%p','+25%','통계적']) assert.ok(summary.includes(text),text);
});
check('analysis association only matches selected saved values', () => {
  const store = upsertCampaign(emptyStore(), a);
  assert.equal(analysisCampaign(store, {...a}).id, a.id);
  assert.equal(analysisCampaign(store, b), undefined);
  assert.equal(analysisCampaign(store, null), undefined);
  assert.equal(store.campaigns[0].revenue, 2000000);
  const edited = {...a, revenue: 3000000};
  assert.equal(analysisCampaign(store, edited), undefined);
  const saved = upsertCampaign(store, edited);
  assert.equal(analysisCampaign(saved, edited).id, a.id);
  assert.equal(store.campaigns[0].revenue, 2000000);
});
check('restore preserves existing and conflicting records and detaches analysis', () => {
  const backup = upsertCampaign(upsertCampaign(emptyStore(),a),b);
  const c = {...a, id:'c', name:'추가 C'};
  const edited = {...a, revenue:3000000};
  const current = {...upsertCampaign(upsertCampaign(upsertCampaign(emptyStore(),edited),b),c), comparisonIds:['a','b']};
  const before = JSON.stringify(current);
  const restored = restoreCampaigns(current,backup);
  assert.equal(JSON.stringify(current),before);
  assert.equal(restored.campaigns.length,4);
  assert.equal(restored.campaigns.find(r=>r.id==='a').revenue,3000000);
  assert.deepEqual(restored.campaigns.find(r=>r.id==='c'),c);
  const recovered = restored.campaigns.find(r=>r.name.endsWith('(복원본)'));
  assert.notEqual(recovered.id,'a'); assert.equal(recovered.revenue,2000000);
  assert.equal(restored.selectedCampaignId,null); assert.deepEqual(restored.comparisonIds,[]);
  assert.equal(analysisCampaign(restored,c),undefined);
});
check('identical backups do not duplicate records; empty backups do not erase data', () => {
  const current = upsertCampaign(emptyStore(),a);
  assert.equal(restoreCampaigns(current,current).campaigns.length,1);
  assert.equal(restoreCampaigns(current,emptyStore()).campaigns.length,1);
  assert.equal(restoreCampaigns(current,current).selectedCampaignId,null);
});
check('failed restore write leaves storage and caller state unchanged', () => {
  const current=upsertCampaign(emptyStore(),a), before=JSON.stringify(current);
  const restored=restoreCampaigns(current,upsertCampaign(emptyStore(),b));
  let raw=before;
  assert.throws(()=>writeStore({setItem(){throw new Error('quota');}},restored),/quota/);
  assert.equal(raw,before); assert.equal(JSON.stringify(current),before);
});
console.log(`${passed} campaign tests passed`);
