// Explicit maintenance command only; builds never contact Google.
import fs from 'node:fs/promises';
import path from 'node:path';
import { createHash } from 'node:crypto';
const root = path.resolve(import.meta.dirname, '../artifacts/adlens');
const dest = path.join(root, 'public/fonts');
const cssUrl = 'https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@400;500;600;700;800&family=Space+Grotesk:wght@400;500;600;700&display=swap';
const userAgent = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
function compact(css) {
  const groups = new Map();
  for (const block of css.match(/@font-face\s*\{[^}]+\}/g)) {
    const weight = block.match(/font-weight: ([\d ]+);/)[1].split(' ').map(Number);
    const key = block.replace(/font-weight: [\d ]+;/, 'font-weight: WEIGHT;');
    groups.set(key, [...(groups.get(key) || []), ...weight]);
  }
  return '/* Official unmodified variable WOFF2; licenses/provenance: /fonts/ */\n' + [...groups].map(([block, weights]) => {
    const min = Math.min(...weights), max = Math.max(...weights);
    return block.replace('WEIGHT', min === max ? String(min) : `${min} ${max}`);
  }).join('\n') + '\n';
}
if (process.argv.includes('--compact-only')) {
  const file = path.join(root, 'src/fonts.css');
  await fs.writeFile(file, compact(await fs.readFile(file, 'utf8')));
  process.exit(0);
}
async function get(url) {
  const response = await fetch(url, { headers: { 'User-Agent': userAgent } });
  if (!response.ok) throw new Error(`${response.status}: ${url}`);
  return Buffer.from(await response.arrayBuffer());
}
await fs.mkdir(dest, { recursive: true });
let css = (await get(cssUrl)).toString();
const urls = [...new Set([...css.matchAll(/url\((https:\/\/fonts\.gstatic\.com\/[^)]+)\)/g)].map(m => m[1]))];
if (!urls.length || urls.some(u => !u.endsWith('.woff2'))) throw new Error('Expected official WOFF2 subsets');
const files = [];
for (let i = 0; i < urls.length; i += 6) {
  const batch = await Promise.all(urls.slice(i, i + 6).map(async url => {
    const data = await get(url);
    if (data.subarray(0, 4).toString() !== 'wOF2') throw new Error('Invalid WOFF2');
    const sha256 = createHash('sha256').update(data).digest('hex');
    const file = sha256.slice(0, 16) + '.woff2';
    await fs.writeFile(path.join(dest, file), data);
    return { url, file, sha256, bytes: data.length };
  }));
  files.push(...batch);
}
for (const entry of files) css = css.replaceAll(entry.url, '/fonts/' + entry.file);
// Preserve Google's complete unicode-range shards, including uncommon Korean syllables.
await fs.writeFile(path.join(root, 'src/fonts.css'), compact(css));
const licenses = [];
for (const family of ['notosanskr', 'spacegrotesk']) {
  const url = `https://raw.githubusercontent.com/google/fonts/main/ofl/${family}/OFL.txt`;
  const data = await get(url);
  if (!data.toString().includes('SIL OPEN FONT LICENSE Version 1.1')) throw new Error('Unexpected license');
  const file = `${family}-OFL.txt`;
  await fs.writeFile(path.join(dest, file), data);
  licenses.push({ url, file, sha256: createHash('sha256').update(data).digest('hex') });
}
await fs.writeFile(path.join(dest, 'manifest.json'), JSON.stringify({ cssUrl, userAgent, fetchedAt: new Date().toISOString(), licenses, files }, null, 2) + '\n');
console.log(JSON.stringify({ files: files.length, bytes: files.reduce((sum, f) => sum + f.bytes, 0) }));
