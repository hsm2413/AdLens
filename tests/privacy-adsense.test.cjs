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
const { publicationErrors, assertPublication, reviewRequirements, deploymentErrors } = load('publication');
const { rejectLegacyAdvertising } = load('no-advertising');
const actual = require('../artifacts/adlens/config/publication.json');
const draft = {...actual, status:'draft', reviewed:false, effectiveDate:'', deploymentApproval:undefined};
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS ' + name); }
const approved = { ...draft, status: 'published', reviewed: true, operatorName: 'Fixture Operator', privacyOfficer: 'Fixture Officer', contactEmail: 'fixture@invalid.test', effectiveDate: '2026-11-19', processingBasis: 'Reviewed fixture', providerRetention: 'Reviewed fixture', thirdPartyDisclosure: 'Reviewed fixture', processors: 'Reviewed fixture', internationalTransfers: 'Reviewed fixture', rightsProcedure: 'Reviewed fixture', safetyMeasures: 'Reviewed fixture' };
approved.legalReview = Object.fromEntries(Object.entries(reviewRequirements).map(([scope, keys]) => [scope, { applicability: 'applicable', reason: 'Reviewed test scope', evidence: ['fixture-reviewed-contract'], requirements: Object.fromEntries(keys.map(key => [key, 'met'])) }]));
test('draft allowed in Preview', () => assert.doesNotThrow(() => assertPublication(draft, 'preview')));
test('draft blocked in Production even with ads off', () => assert.throws(() => assertPublication(draft, 'production'), /blocked/));
test('confirmed operational fields do not approve unresolved legal fields', () => {
  assert.match(draft.rightsProcedure, /이의.*문의 이메일.*재검토/);
  assert.match(draft.safetyMeasures, /2단계 인증.*자동 전달하지 않으며.*별도 백업을 사용하지 않습니다/);
  assert.match(draft.safetyMeasures, /계정 접근자 범위나 제공업체 내부 사본의 부재를 보장하지 않습니다/);
  for (const field of ['processingBasis', 'providerRetention', 'thirdPartyDisclosure', 'processors', 'internationalTransfers']) assert.ok(draft[field].trim());
  assert.equal(draft.legalReview.naverProcessing.applicability, 'unknown');
  const errors = publicationErrors({ ...draft, status: 'published', reviewed: true, effectiveDate: '2026-11-26' });
  assert.ok(errors.includes('Unmet requirement: naverProcessing.contract'));
  assert.ok(errors.includes('Unresolved applicability: naverProcessing'));
  assert.ok(errors.includes('Unresolved applicability: vercelTransfer'));
});
test('no separate disclosure does not approve hosting or mail processing', () => {
  assert.equal(draft.legalReview.serviceDisclosure.applicability, 'not_applicable');
  assert.deepEqual(draft.legalReview.serviceDisclosure.requirements, { basis: 'not_applicable', disclosure: 'not_applicable' });
  const errors = publicationErrors({ ...draft, status: 'published', reviewed: true, effectiveDate: '2026-11-27' });
  assert.ok(!errors.some(error => error.includes('serviceDisclosure')));
  for (const scope of ['vercelProcessing', 'vercelTransfer', 'naverProcessing', 'naverTransfer']) {
    assert.ok(errors.includes('Unresolved applicability: ' + scope));
    for (const key of reviewRequirements[scope]) assert.ok(errors.includes('Unmet requirement: ' + scope + '.' + key));
  }
});
test('completed fixture passes publication guard', () => assert.deepEqual(publicationErrors(approved), []));
for (const field of Object.keys(approved).filter(x => !['status', 'reviewed', 'legalReview', 'deploymentApproval'].includes(x))) {
  test('Production rejects missing ' + field, () => assert.throws(() => assertPublication({ ...approved, [field]: '' }, 'production')));
}
for (const scope of Object.keys(reviewRequirements)) {
  test('missing scope blocked: ' + scope, () => {
    const fixture = structuredClone(approved); delete fixture.legalReview[scope];
    assert.throws(() => assertPublication(fixture, 'production'));
  });
  test('unknown scope cannot be approved: ' + scope, () => {
    const fixture = structuredClone(approved); fixture.legalReview[scope].applicability = 'unknown';
    assert.throws(() => assertPublication(fixture, 'production'));
  });
  test('unsupported non-applicability blocked: ' + scope, () => {
    const fixture = structuredClone(approved); fixture.legalReview[scope] = {applicability:'not_applicable',reason:'',evidence:[],requirements:{}};
    assert.throws(() => assertPublication(fixture, 'production'));
  });
  for (const requirement of reviewRequirements[scope]) test('pending requirement blocked: ' + scope + '.' + requirement, () => {
    const fixture = structuredClone(approved); fixture.legalReview[scope].requirements[requirement] = 'pending';
    assert.throws(() => assertPublication(fixture, 'production'));
  });
}
test('evidenced non-applicable scopes need no inapplicable disclosure text', () => {
  const fixture = structuredClone(approved);
  for (const [scope, keys] of Object.entries(reviewRequirements)) fixture.legalReview[scope] = {applicability:'not_applicable',reason:'Fixture has no external processing path',evidence:['reviewed-fixture-data-flow'],requirements:Object.fromEntries(keys.map(key => [key,'not_applicable']))};
  fixture.thirdPartyDisclosure = ''; fixture.processors = ''; fixture.internationalTransfers = '';
  assert.deepEqual(publicationErrors(fixture), []);
});
test('malformed or removed review inventory fails closed', () => {
  for (const legalReview of [undefined, null, {}, 'approved']) assert.throws(() => assertPublication({...approved, legalReview}, 'production'));
});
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

test('operator approval permits deployment without certifying legal review', () => { assert.deepEqual(deploymentErrors(actual), []); assert.ok(publicationErrors(actual).length); assert.equal(actual.reviewed, false); });
for (const key of ['contract','safeguards']) test('confirmed or malformed failure is never accepted: '+key, () => { const p=structuredClone(actual); p.legalReview.naverProcessing.requirements[key]='unmet'; assert.ok(deploymentErrors(p).length); });
test('recorded confirmed failures block deployment', () => { const p=structuredClone(actual); p.deploymentApproval.confirmedFailures=['fixture confirmed failure']; assert.ok(deploymentErrors(p).length); });
test('missing approval and missing scope still block deployment', () => { const p=structuredClone(actual); p.deploymentApproval.approved=false; assert.ok(deploymentErrors(p).length); p.deploymentApproval.approved=true; delete p.legalReview.naverProcessing; assert.ok(deploymentErrors(p).length); });
test('operator cannot accept missing notice or evidence', () => { for(const field of ['contactEmail','internationalTransfers']) { const p=structuredClone(actual); p[field]=''; assert.ok(deploymentErrors(p).length); } const p=structuredClone(actual); p.legalReview.vercelTransfer.evidence=[]; assert.ok(deploymentErrors(p).length); });
