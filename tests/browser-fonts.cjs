const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const url = process.env.ADLENS_TEST_URL || 'http://127.0.0.1:5175';
const out = process.env.ADLENS_QA_DIR || path.join(require('node:os').tmpdir(), 'adlens-fonts');
const baseline = process.env.ADLENS_FONT_BASELINE === '1';
(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage();
  const requests = [], failed = [], errors = [], results = [];
  const safeUrl = raw => { const u = new URL(raw); return u.origin + u.pathname; };
  page.on('request', r => requests.push(safeUrl(r.url())));
  page.on('requestfailed', r => failed.push({ url: safeUrl(r.url()), error: r.failure()?.errorText }));
  page.on('pageerror', e => errors.push(e.message));
  try {
    if (process.env.ADLENS_TEST_AUTH_URL) await page.goto(process.env.ADLENS_TEST_AUTH_URL);
    await page.goto(url + '/input');
    await page.getByTestId('button-fill-sample').click();
    await page.getByTestId('button-submit-analysis').click();
    // Diagnosis creates default settings on its first visit; initialize before snapshot.
    await page.goto(url + '/diagnosis');
    await page.waitForFunction(() => localStorage.getItem('adlens_decision_settings_v2'));
    const storage = await page.evaluate(() => ({ ...localStorage }));
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('DOM.enable'); await cdp.send('CSS.enable');
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/', '/input', '/dashboard', '/diagnosis', '/simulation', '/campaigns', '/compare', '/privacy']) {
        await page.goto(url + route);
        await page.locator('footer').waitFor();
        await page.evaluate(() => document.fonts.ready);
        // Let existing route entrance animations finish before comparing geometry.
        await page.waitForTimeout(600);
        const key = (route.slice(1) || 'home') + '-' + width;
        const metrics = await page.locator('h1,h2,h3,button,label,input,nav a').evaluateAll(elements => elements.filter(el => el.getBoundingClientRect().width).map(el => {
          const r = el.getBoundingClientRect(), s = getComputedStyle(el);
          return { text: el.textContent, font: s.fontFamily, weight: s.fontWeight, size: s.fontSize, lineHeight: s.lineHeight,
            x: r.x, y: r.y, width: r.width, height: r.height };
        }));
        assert.ok(metrics.every(m => !m.font.includes('Inter')), 'Inter is unused');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1), key + ' overflow');
        const { root } = await cdp.send('DOM.getDocument');
        const { nodeIds } = await cdp.send('DOM.querySelectorAll', { nodeId: root.nodeId, selector: 'h1,h2,p,.display-font' });
        const fonts = new Set();
        for (const nodeId of nodeIds.slice(0, 30)) {
          const rendered = await cdp.send('CSS.getPlatformFontsForNode', { nodeId });
          rendered.fonts.filter(f => f.isCustomFont && f.glyphCount).forEach(f => fonts.add(f.familyName));
        }
        assert.ok([...fonts].some(f => /Noto Sans KR/.test(f)), key + ' actual Korean webfont');
        if (route === '/') assert.ok([...fonts].some(f => /Space Grotesk/.test(f)), 'actual display webfont');
        if (baseline) await fs.writeFile(path.join(out, key + '-baseline.json'), JSON.stringify(metrics));
        else if (route !== '/privacy' && process.env.ADLENS_COMPARE_BASELINE === '1') {
          const old = JSON.parse(await fs.readFile(path.join(out, key + '-baseline.json')));
          assert.equal(metrics.length, old.length, key);
          metrics.forEach((m, i) => {
            for (const prop of ['text', 'font', 'weight', 'size', 'lineHeight']) assert.equal(m[prop], old[i][prop], key + ' ' + prop);
            for (const prop of ['x', 'y', 'width', 'height']) assert.ok(Math.abs(m[prop] - old[i][prop]) < 1, key + ' geometry ' + prop);
          });
        }
        await page.screenshot({ path: path.join(out, key + (baseline ? '-before' : '-after') + '.png'), fullPage: true, animations: 'disabled' });
        results.push({ key, fonts: [...fonts], elements: metrics.length });
        console.log('PASS fonts', key);
      }
    }
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), storage);
    if (!baseline) {
      assert.deepEqual(requests.filter(u => /fonts\.(googleapis|gstatic)\.com|googlesyndication|doubleclick|google-analytics|fundingchoices/.test(u)), []);
      assert.ok(requests.some(u => new URL(u).pathname.startsWith('/fonts/') && u.endsWith('.woff2')));
      assert.deepEqual(failed, []);
    }
    assert.deepEqual(errors, []);
    console.log('PASS fonts storage, network and console; 24 layouts');
  } finally {
    await fs.writeFile(path.join(out, baseline ? 'baseline-results.json' : 'font-results.json'), JSON.stringify({ results, requests, failed, errors }, null, 2));
    await browser.close();
  }
})().catch(e => { console.error(e); process.exitCode = 1; });
