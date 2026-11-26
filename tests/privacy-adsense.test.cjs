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
const { publicationErrors, assertPublication, validateAdPreparation, adsTxt, verificationAccount } = load('publication');
const { ensureAdSenseScript } = load('adsense');
const draft = require('../artifacts/adlens/config/publication.json');
let count = 0;
function test(name, fn) { fn(); count++; console.log('PASS ' + name); }
const off = { mode: 'off', publisherId: '', adsTxtLine: '' };
// Official documentation-shaped fixtures, never written to public build artifacts.
const verify = { mode: 'verify', publisherId: 'ca-pub-0000000000000000', adsTxtLine: 'google.com, pub-0000000000000000, DIRECT, f08c47fec0942fa0' };
const approved = { ...draft, status: 'published', reviewed: true, operatorName: 'Fixture Operator', privacyOfficer: 'Fixture Officer', contactEmail: 'fixture@invalid.test', effectiveDate: '2026-11-19', processingBasis: 'Reviewed fixture', providerRetention: 'Reviewed fixture', thirdPartyDisclosure: 'Reviewed fixture', processors: 'Reviewed fixture', internationalTransfers: 'Reviewed fixture', rightsProcedure: 'Reviewed fixture', safetyMeasures: 'Reviewed fixture' };
test('draft allowed in Preview', () => assert.doesNotThrow(() => assertPublication(draft, off, 'preview')));
test('draft blocked in Production even with ads off', () => assert.throws(() => assertPublication(draft, off, 'production'), /blocked/));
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
  test('Production rejects missing ' + field, () => assert.throws(() => assertPublication({ ...approved, [field]: '' }, off, 'production')));
}
test('invalid date blocked', () => assert.ok(publicationErrors({ ...approved, effectiveDate: '2026-02-30' }).length));
test('placeholder blocked', () => assert.ok(publicationErrors({ ...approved, operatorName: '미정' }).length));
test('off has no account verification', () => assert.equal(verificationAccount(off, 'production'), null));
test('verification uses configured ID in production', () => assert.equal(verificationAccount(verify, 'production'), verify.publisherId));
for (const env of ['preview', 'development']) {
  test(env + ' omits verification ID', () => assert.equal(verificationAccount(verify, env), null));
  test(env + ' omits seller ID', () => assert.doesNotMatch(adsTxt(verify, env), /pub-/));
}
test('off ads.txt is comment only', () => assert.match(adsTxt(off, 'production'), /^#.*\n$/));
test('configured exact ads.txt entry', () => assert.equal(adsTxt(verify, 'production'), verify.adsTxtLine + '\n'));
test('missing publisher blocked for verification', () => assert.throws(() => validateAdPreparation({ ...off, mode: 'verify' })));
test('malformed publisher blocked', () => assert.throws(() => validateAdPreparation({ ...off, publisherId: 'injected"><script>' })));
test('mismatched seller blocked', () => assert.throws(() => validateAdPreparation({ ...verify, adsTxtLine: verify.adsTxtLine.replace('0000000000000000', '1111111111111111') })));
test('automatic ads cannot be enabled before CMP integration', () => assert.throws(() => validateAdPreparation({ ...verify, mode: 'auto' }), /Live ads are disabled/));
function documentMock() {
  const scripts = [];
  return { scripts, querySelector: () => scripts[0] || null, createElement: () => ({}), head: { appendChild: x => scripts.push(x) } };
}
const permission = { environment: 'production', publisherId: verify.publisherId, siteApproved: true, privacyPublished: true, commercialHostingReviewed: true, certifiedCmpReady: true, consent: 'granted' };
for (const [key, value] of Object.entries({ environment: 'preview', publisherId: '', siteApproved: false, privacyPublished: false, commercialHostingReviewed: false, certifiedCmpReady: false, consent: 'unknown' })) {
  test('script denied without ' + key, () => { const doc = documentMock(); assert.equal(ensureAdSenseScript(doc, { ...permission, [key]: value }), false); assert.equal(doc.scripts.length, 0); });
}
test('denied consent never loads script', () => { const doc = documentMock(); assert.equal(ensureAdSenseScript(doc, { ...permission, consent: 'denied' }), false); assert.equal(doc.scripts.length, 0); });
test('script seam uses official URL and deduplicates (mock only)', () => {
  const doc = documentMock(); ensureAdSenseScript(doc, permission); ensureAdSenseScript(doc, permission);
  assert.equal(doc.scripts.length, 1); assert.equal(doc.scripts[0].crossOrigin, 'anonymous');
  assert.equal(doc.scripts[0].src, 'https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=' + verify.publisherId);
});
console.log(count + ' publication/privacy checks passed');

