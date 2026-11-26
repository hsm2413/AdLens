const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');
function load(name) {
  const file = path.resolve(__dirname, '../artifacts/adlens/src/lib/' + name + '.ts');
  const loaded = new Module(file, module);
  loaded.filename = file; loaded.paths = module.paths;
  loaded._compile(ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.CommonJS } }).outputText, file);
  return loaded.exports;
}
const { publicationErrors, assertPublication } = load('publication');
const { rejectLegacyAdvertising } = load('no-advertising');
const draft = require('../artifacts/adlens/config/publication.json');
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS ' + name); }
const approved = { ...draft, status: 'published', reviewed: true, operatorName: 'Fixture Operator', privacyOfficer: 'Fixture Officer', contactEmail: 'fixture@invalid.test', effectiveDate: '2026-11-19', processingBasis: 'Reviewed fixture', providerRetention: 'Reviewed fixture', thirdPartyDisclosure: 'Reviewed fixture', processors: 'Reviewed fixture', internationalTransfers: 'Reviewed fixture', rightsProcedure: 'Reviewed fixture', safetyMeasures: 'Reviewed fixture' };
test('draft allowed in Preview', () => assert.doesNotThrow(() => assertPublication(draft, 'preview')));
test('draft blocked in Production even with ads off', () => assert.throws(() => assertPublication(draft, 'production'), /blocked/));
test('confirmed operational fields do not approve unresolved legal fields', () => {
  assert.match(draft.rightsProcedure, /이의.*문의 이메일.*재검토/);
  assert.match(draft.safetyMeasures, /2단계 인증.*자동 전달하지 않으며.*별도 백업을 사용하지 않습니다/);
  assert.match(draft.safetyMeasures, /계정 접근자 범위나 제공업체 내부 사본의 부재를 보장하지 않습니다/);
  for (const field of ['processingBasis', 'providerRetention', 'thirdPartyDisclosure', 'processors', 'internationalTransfers']) {
    assert.equal(draft[field], '');
    assert.ok(publicationErrors({ ...draft, status: 'published', reviewed: true, effectiveDate: '2026-11-26' }).includes('Missing reviewed field: ' + field));
  }
});
test('completed fixture passes publication guard', () => assert.deepEqual(publicationErrors(approved), []));
for (const field of Object.keys(approved).filter(x => !['status', 'reviewed'].includes(x))) {
  test('Production rejects missing ' + field, () => assert.throws(() => assertPublication({ ...approved, [field]: '' }, 'production')));
}
test('invalid date blocked', () => assert.ok(publicationErrors({ ...approved, effectiveDate: '2026-02-30' }).length));
test('placeholder blocked', () => assert.ok(publicationErrors({ ...approved, operatorName: '미정' }).length));
test('unreviewed complete fixture blocked', () => assert.throws(() => assertPublication({ ...approved, reviewed: false }, 'production')));
test('unpublished complete fixture blocked', () => assert.throws(() => assertPublication({ ...approved, status: 'draft' }, 'production')));
test('invalid email blocked', () => assert.throws(() => assertPublication({ ...approved, contactEmail: 'invalid' }, 'production')));
test('unset and off legacy mode accepted', () => { rejectLegacyAdvertising({}); rejectLegacyAdvertising({ ADSENSE_MODE: 'off' }); });
for (const mode of ['verify', 'live', 'auto', 'OFF', 'unexpected']) {
  test('legacy advertising rejected: ' + mode, () => assert.throws(() => rejectLegacyAdvertising({ ADSENSE_MODE: mode }), /Advertising is not supported/));
}
for (const key of ['ADSENSE_PUBLISHER_ID', 'ADSENSE_ADS_TXT_LINE']) {
  test('stale advertising configuration rejected: ' + key, () => assert.throws(() => rejectLegacyAdvertising({ [key]: 'stale' }), /Advertising is not supported/));
}
test('ads.txt is static comment only', () => {
  const value = fs.readFileSync(path.resolve(__dirname, '../artifacts/adlens/public/ads.txt'), 'utf8');
  assert.ok(value.trim().split('\n').every(line => line.startsWith('#')));
  assert.doesNotMatch(value, /pub-|DIRECT|RESELLER|<html/i);
});
console.log(count + ' publication/privacy checks passed');
