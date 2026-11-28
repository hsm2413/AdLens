const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { createHash } = require('node:crypto');
const root = path.resolve(__dirname, '../artifacts/adlens');
const css = fs.readFileSync(path.join(root, 'src/fonts.css'), 'utf8');
const manifest = JSON.parse(fs.readFileSync(path.join(root, 'public/fonts/manifest.json')));
let count = 0;
function test(name, fn) { fn(); console.log('PASS fonts', name); count++; }
test('active HTML/CSS have no Google Fonts dependencies or unused Inter', () => {
  const active = css + fs.readFileSync(path.join(root, 'src/index.css'), 'utf8') + fs.readFileSync(path.join(root, 'index.html'), 'utf8');
  assert.doesNotMatch(active, /https?:\/\/(?:fonts\.googleapis\.com|fonts\.gstatic\.com)|family=Inter/);
  assert.match(active, /@import '\.\/fonts.css'/);
});
test('official WOFF2 provenance and file integrity', () => {
  for (const file of manifest.files) {
    assert.equal(new URL(file.url).hostname, 'fonts.gstatic.com');
    const data = fs.readFileSync(path.join(root, 'public/fonts', file.file));
    assert.equal(data.subarray(0, 4).toString(), 'wOF2');
    assert.equal(data.length, file.bytes);
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256);
    assert.ok(css.includes('/fonts/' + file.file));
  }
  for (const match of css.matchAll(/url\(\/fonts\/([^)]+)\)/g)) assert.ok(manifest.files.some(f => f.file === match[1]));
});
test('both original OFL licenses retained', () => {
  assert.equal(manifest.licenses.length, 2);
  for (const file of manifest.licenses) {
    const data = fs.readFileSync(path.join(root, 'public/fonts', file.file));
    assert.equal(createHash('sha256').update(data).digest('hex'), file.sha256);
    assert.match(data.toString(), /Copyright[\s\S]*SIL OPEN FONT LICENSE Version 1.1/);
  }
});
test('all Korean syllables covered at all five existing weights', () => {
  for (const weight of [400, 500, 600, 700, 800]) {
    const covered = new Set();
    const blocks = css.match(/@font-face\s*\{[^}]+\}/g);
    for (const block of blocks.filter(b => {
      const weights = b.match(/font-weight: ([\d ]+);/)[1].split(' ').map(Number);
      return b.includes("'Noto Sans KR'") && weight >= weights[0] && weight <= weights.at(-1);
    })) {
      assert.match(block, /font-display: swap/);
      for (const [, start, end] of block.matchAll(/U\+([0-9a-f]+)(?:-([0-9a-f]+))?/gi))
        for (let n = parseInt(start, 16); n <= parseInt(end || start, 16); n++) covered.add(n);
    }
    for (let n = 0xac00; n <= 0xd7a3; n++) assert.ok(covered.has(n), 'missing Hangul ' + n.toString(16));
  }
});
test('publication approval preserves unresolved legal review and font settings', () => {
  const config = JSON.parse(fs.readFileSync(path.join(root, 'config/publication.json')));
  assert.equal(config.status, 'published'); assert.equal(config.reviewed, false);
  assert.equal(config.effectiveDate, '2026-11-28'); assert.equal(config.deploymentApproval.approved, true);
  for (const key of ['processingBasis', 'providerRetention', 'thirdPartyDisclosure', 'processors', 'internationalTransfers']) assert.ok(config[key].trim());
  assert.equal(config.legalReview.naverProcessing.requirements.contract, 'pending');
  assert.equal(config.legalReview.vercelTransfer.applicability, 'unknown');
  assert.match(fs.readFileSync(path.join(root, '.env.example'), 'utf8'), /^ADSENSE_MODE=off$/m);
});
console.log(`${count} font checks passed`);
