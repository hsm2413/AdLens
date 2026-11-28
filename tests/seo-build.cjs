const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '../artifacts/adlens/dist/public');
const preview = process.env.SEO_TEST_PREVIEW === '1';
for (const route of ['', 'input', 'privacy', 'dashboard', 'diagnosis', 'simulation', 'campaigns', 'compare']) {
  const html = fs.readFileSync(path.join(root, route, 'index.html'), 'utf8');
  assert.match(html, /name="naver-site-verification" content="019e9bf254f6e72909c94c3d2e762d4e719b5933"/);
  assert.ok(html.includes('rel="canonical" href="https://ad-lens-alpha.vercel.app/' + route + '"'));
  assert.equal((html.match(/rel="canonical"/g)||[]).length, 1);
  assert.ok(html.includes('<h1>'));
  const schema=JSON.parse(html.match(/<script type="application\/ld\+json">(.*?)<\/script>/s)[1]);
  assert.equal(schema['@type'], 'WebApplication'); assert.equal(schema.offers.price,'0');
  assert.equal(html.includes('noindex, nofollow'), preview || !['','input','privacy'].includes(route));
}
const sitemap=fs.readFileSync(path.join(root,'sitemap.xml'),'utf8');
assert.equal((sitemap.match(/<url>/g)||[]).length,3);
assert.doesNotMatch(sitemap,/dashboard|diagnosis|simulation|campaigns|compare/);
assert.match(fs.readFileSync(path.join(root,'robots.txt'),'utf8'), /Sitemap: https:\/\/ad-lens-alpha.vercel.app\/sitemap.xml/);
console.log('PASS SEO build: 8 route HTML, verification, canonical, schema, indexing, sitemap and robots');
