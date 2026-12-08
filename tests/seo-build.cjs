const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../artifacts/adlens/dist/public');
const preview = process.env.SEO_TEST_PREVIEW === '1';
for (const route of ['', 'features', 'input', 'privacy', 'dashboard', 'diagnosis', 'simulation', 'campaigns', 'compare']) {
  const html = fs.readFileSync(path.join(root, route, 'index.html'), 'utf8');
  assert.match(html, /name="naver-site-verification" content="019e9bf254f6e72909c94c3d2e762d4e719b5933"/);
  assert.ok(html.includes('rel="canonical" href="https://ad-lens-alpha.vercel.app/' + route + '"'));
  assert.equal((html.match(/rel="canonical"/g)||[]).length, 1);
  assert.ok(html.includes('<h1>'));
  const descriptions = [...html.matchAll(/<meta (?:name="description"|property="og:description"|name="twitter:description") content="([^"]*)"/g)].map(match => match[1]);
  assert.equal(descriptions.length, 3);
  assert.ok(descriptions.every(value => [...value].length <= 80));
  assert.equal(new Set(descriptions).size, 1, 'initial descriptions must agree');
  if (!route) assert.equal(descriptions[0], 'CTR·CPC·CVR·CPA·ROAS 계산부터 광고 성과 진단, 광고 예산 계산 및 캠페인 비교까지 무료로 이용하세요.');
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(schema['@type'], 'WebApplication'); assert.equal(schema.offers.price,'0');
  for (const tag of ['<meta property="og:image" content="https://ad-lens-alpha.vercel.app/og-image.png"','<meta name="twitter:image" content="https://ad-lens-alpha.vercel.app/og-image.png"','<meta name="twitter:card" content="summary_large_image"']) assert.ok(html.includes(tag), route + ' missing ' + tag);
  assert.equal(html.includes('noindex, nofollow'), preview || !['','features','input','privacy'].includes(route));
}
const og=fs.readFileSync(path.join(root,'og-image.png'));
assert.equal(og.readUInt32BE(16),1200); assert.equal(og.readUInt32BE(20),630); assert.equal(og.subarray(1,4).toString(),'PNG');
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
assert.equal((sitemap.match(/<url>/g)||[]).length,3);
assert.doesNotMatch(sitemap,/dashboard|diagnosis|simulation|campaigns|compare/);
assert.match(fs.readFileSync(path.join(root,'robots.txt'),'utf8'), /Sitemap: https:\/\/ad-lens-alpha.vercel.app\/sitemap.xml/);
console.log('PASS SEO build: 8 route HTML, verification, canonical, schema, indexing, sitemap and robots');
