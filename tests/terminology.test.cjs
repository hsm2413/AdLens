const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

const root = path.resolve(__dirname, '..');
const app = fs.readFileSync(path.join(root, 'artifacts/adlens/src/App.tsx'), 'utf8');
const entry = fs.readFileSync(path.join(root, 'artifacts/adlens/src/pages/entry.tsx'), 'utf8');
const enginePath = path.join(root, 'artifacts/adlens/src/lib/decision-engine.ts');
const js = ts.transpileModule(fs.readFileSync(enginePath, 'utf8'), {
  fileName: enginePath,
  compilerOptions: {target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS},
}).outputText;
const mod = new Module(enginePath, module);
mod.filename = enginePath;
mod.paths = module.paths;
mod._compile(js, enginePath);
const {buildExperimentIdea, analyzeGoal} = mod.exports;

let count = 0;
const verify = (label, fn) => { fn(); count++; console.log(`PASS ${label}`); };
const expected = [
  '광고비 차감 후 매출', '객단가 (AOV)', '1,000회 노출당 수익 (RPM)',
  '클릭당 수익(RPC)', '광고비 비중(ACOS)', '광고의 숫자를,',
  '광고-랜딩페이지 메시지 일치', '함께 확인할 지표',
  '02. 1차 A/B 테스트', '03. 2차 A/B 테스트',
  '광고 예산 계산기', '성과 진단, 광고 예산 계산기와 캠페인 비교까지',
  '클릭하여 시작', '광고비 대비 매출 비율을 나타낸 값입니다.',
];
for (const label of expected) verify(`contains ${label}`, () => assert.ok(app.includes(label) || entry.includes(label) || (label === '광고-랜딩페이지 메시지 일치' && fs.readFileSync(enginePath, 'utf8').includes(label))));
verify('old generic simulation label replaced', () => assert.ok(!app.includes('예산 시뮬레이션')));
verify('old warning under each simulation result removed', () => {
  for (const item of ['현재 클릭 효율 유지 가정', '현재 전환 효율 유지 가정', '현재 매출 효율 유지 가정']) assert.ok(!app.includes(item));
  assert.ok(app.includes('data-testid="simulation-disclaimer"'));
});
verify('selected media options Google Naver Meta TikTok Kakao only', () => {
  const selectMarkup = app.split('id="campaign-channel"')[1].split('</select>')[0];
  const choices = [...selectMarkup.matchAll(/<option value="([^"]+)">([^<]+)<\/option>/g)].map(m=>[m[1],m[2]]);
  assert.deepEqual(choices, [['google','Google'],['naver','네이버'],['meta','Meta'],['tiktok','TikTok'],['kakao','카카오']]);
});
for (const ch of ['google','naver','meta','tiktok','kakao']) {
  for (const mode of ['conversion','cpc']) {
    verify(`${ch} ${mode} produces contextual experiment`, () => {
      const idea=buildExperimentIdea(ch, 'purchase', mode);
      assert.ok(idea.name.length > 3 && idea.hypothesis.length > 10 && idea.a && idea.b);
      assert.ok(idea.name.includes(ch==='google'?'Google':ch==='naver'?'네이버':ch==='meta'?'Meta':ch==='tiktok'?'TikTok':'카카오'));
    });
  }
}
verify('original ROAS math retained', () => {
  const x=analyzeGoal({spend:500000,impressions:100000,clicks:2500,conversions:100,revenue:2000000},500);
  assert.equal(x.currentRoas,400); assert.equal(x.revenueRequired,2500000);assert.equal(x.conversion.conversions,125);
});
verify('revenue is not mislabeled as net profit', () => {
  assert.ok(app.includes("revenue: { label: '매출'"));
  assert.ok(!app.includes("label: '총 순이익'"));
});
console.log(`Passed ${count} terminology checks.`);
