const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const Module = require('node:module');
const ts = require('typescript');

// The tests can run immediately after `pnpm install`, without an additional test framework.
const filename = path.resolve(__dirname, '../artifacts/adlens/src/lib/decision-engine.ts');
const code = fs.readFileSync(filename, 'utf8');
const js = ts.transpileModule(code, {
  fileName: filename,
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
}).outputText;
const loaded = new Module(filename, module);
loaded.filename = filename;
loaded.paths = module.paths;
loaded._compile(js, filename);
const {analyzeGoal, decisionSummary, buildExperimentIdea} = loaded.exports;

const demo = {spend: 500000, impressions: 100000, clicks: 2500, conversions: 100, revenue: 2000000};
let passed = 0;
function check(name, fn) {
  try { fn(); console.log('PASS', name); passed += 1; }
  catch (error) { console.error('FAIL', name); throw error; }
}
function approx(actual, expected, tolerance=1e-7) {
  assert.ok(actual !== null && Math.abs(actual-expected) <= tolerance, `${actual} differs from ${expected}`);
}

check('sample baseline ROAS 400%', () => approx(analyzeGoal(demo, 500).currentRoas, 400));
check('500% target revenue 2.5m', () => approx(analyzeGoal(demo, 500).revenueRequired, 2500000));
check('500% target revenue gap 0.5m', () => approx(analyzeGoal(demo, 500).extraRevenue, 500000));
check('500% target 125 conversions', () => assert.equal(analyzeGoal(demo, 500).conversion.conversions,125));
check('500% target +25 conversions', () => assert.equal(analyzeGoal(demo, 500).conversion.extraConversions,25));
check('500% target CVR 5%', () => approx(analyzeGoal(demo, 500).conversion.value,5));
check('500% target CPC 160', () => approx(analyzeGoal(demo, 500).cpc.value,160));
check('500% CPC change -20%', () => approx(analyzeGoal(demo, 500).cpc.change,-20));
check('target 300% already met', () => assert.equal(analyzeGoal(demo, 300).status,'met'));
check('target 0 invalid', () => assert.equal(analyzeGoal(demo, 0).status,'unavailable'));
check('target NaN invalid', () => assert.equal(analyzeGoal(demo, NaN).status,'unavailable'));
check('margin 25% breakeven ROAS 400%', () => approx(analyzeGoal(demo,500,25).breakEvenRoas,400));
check('margin 25% contribution 0', () => approx(analyzeGoal(demo,500,25).contributionAfterAds,0));
check('margin 30% contribution 100k', () => approx(analyzeGoal(demo,500,30).contributionAfterAds,100000));
check('margin >100% ignored', () => assert.equal(analyzeGoal(demo,500,101).contributionAfterAds,null));
check('zero spend returns unavailable and no throw', () => assert.equal(analyzeGoal({...demo,spend:0},500).status,'unavailable'));
check('zero conversions gracefully mark conversion path unavailable', () => assert.equal(analyzeGoal({...demo,conversions:0},500).conversion.available,false));
check('zero revenue gracefully mark cpc path unavailable', () => assert.equal(analyzeGoal({...demo,revenue:0},500).cpc.available,false));
check('insufficient click ceiling flags impossible conversion target', () => assert.equal(analyzeGoal(demo,12000).conversion.feasible,false));
check('no default benchmark in summary', () => assert.match(decisionSummary(analyzeGoal(demo,500)),/목표/));
check('Meta CPC test is channel-specific', () => assert.match(buildExperimentIdea('meta','purchase','cpc').name,/Meta/));
check('Search CVR test maps search intent', () => assert.match(buildExperimentIdea('search','purchase','conversion').hypothesis,/검색어/));
check('Display conversion test references banner', () => assert.match(buildExperimentIdea('display','purchase','conversion').name,/배너/));
check('Lead flow uses lead CTA', () => assert.match(buildExperimentIdea('meta','lead','conversion').hypothesis,/문의·상담/));
check('Generic fallback does not assert cause', () => assert.match(buildExperimentIdea('other','other','conversion').evidence,/가설/));
console.log(`Passed ${passed} decision-engine checks.`);
