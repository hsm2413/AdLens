// Real-browser regression for grouped inputs; use an isolated Chrome profile.
// ADLENS_TEST_URL selects local/Preview, ADLENS_TEST_AUTH_URL can establish Preview access.
// ADLENS_QA_DIR stores per-case results and failure screenshots outside the source tree.
const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const url = process.env.ADLENS_TEST_URL || 'http://127.0.0.1:5173';
const out = process.env.ADLENS_QA_DIR || path.join(require('node:os').tmpdir(), 'adlens-input-caret');
(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const results = [], errors = [];
  page.on('pageerror', e => errors.push(e.message));
  // Observes frame completion only to verify that no old restoration remains.
  // No timeout/retry is added between cursor movement and typing.
  const frame = () => page.evaluate(() => new Promise(r => requestAnimationFrame(() => requestAnimationFrame(r))));
  const check = async (field, name, action, expected, caret) => {
    if (process.env.ADLENS_CARET_RACE_ONLY === '1' && !name.includes('-race-')) return;
    try {
      await action();
      await frame();
      const actual = await field.evaluate(el => ({ value: el.value, start: el.selectionStart, end: el.selectionEnd }));
      const result = { name, expected, caret, ...actual };
      results.push(result);
      assert.equal(actual.value, expected);
      assert.equal(actual.start, caret);
      assert.equal(actual.end, caret);
      result.pass = true;
    } catch (error) {
      results.push({ name, pass: false, error: error.message });
      await page.screenshot({ path: path.join(out, name.replace(/[^a-z0-9-]/gi, '_') + '.png'), fullPage: true });
      throw error;
    }
  };
  try {
    if (process.env.ADLENS_TEST_AUTH_URL) await page.goto(process.env.ADLENS_TEST_AUTH_URL);
    await page.goto(url + '/input');
    await page.getByTestId('button-fill-sample').click();
    await page.getByTestId('button-submit-analysis').click();
    for (const [route, id] of [
      ['/diagnosis', 'input-target-roas'],
      ['/simulation', 'input-simulation-budget'],
      ...['ad-spend', 'impressions', 'clicks', 'conversions', 'revenue'].map(x => ['/input', 'input-' + x]),
    ]) {
      await page.goto(url + route);
      const field = page.getByTestId(id);
      const place = (start, end = start) => field.evaluate((el, [a, b]) => el.setSelectionRange(a, b), [start, end]);
      await check(field, id + '-insert', async () => {
        await field.fill('1,234.50'); await place(1); await field.press('5');
      }, '15,234.50', 2);
      await check(field, id + '-backspace', async () => {
        await field.fill('1,234.50'); await place(4); await field.press('Backspace');
      }, '124.50', 2);
      await check(field, id + '-delete', async () => {
        await field.fill('1,234.50'); await place(3); await field.press('Delete');
      }, '124.50', 2);
      await check(field, id + '-selection', async () => {
        await field.fill('1,234.50'); await place(2, 4); await field.press('9');
      }, '194.50', 2);
      await check(field, id + '-decimal', async () => {
        await field.fill('1234.'); await field.pressSequentially('50');
      }, '1,234.50', 8);
      await check(field, id + '-limit', async () => {
        await field.fill(''); await field.pressSequentially('1234567890123');
      }, '123,456,789,012', 15);
      await check(field, id + '-limit-decimal', async () => {
        await field.fill('1234567890.123');
      }, '1,234,567,890.12', 16);
      await check(field, id + '-rapid', async () => {
        await field.fill('1234.50'); await place(1); await field.pressSequentially('56');
        await field.press('ArrowLeft'); await field.press('7'); await field.press('Backspace');
      }, '156,234.50', 2);
      await check(field, id + '-click', async () => {
        await field.fill('1,234.50');
        const point = await field.evaluate(el => {
          const rect = el.getBoundingClientRect(), style = getComputedStyle(el);
          const canvas = document.createElement('canvas'), ctx = canvas.getContext('2d');
          ctx.font = style.font;
          return { x: rect.left + parseFloat(style.borderLeftWidth) + parseFloat(style.paddingLeft) + ctx.measureText('1').width, y: rect.top + rect.height / 2 };
        });
        await page.mouse.click(point.x, point.y);
        assert.equal(await field.evaluate(el => el.selectionStart), 1);
        await field.press('5');
      }, '15,234.50', 2);
      // Place a new user selection during input bubbling, before any deferred
      // restoration from React's input handler can run. The old rAF code moves
      // it back to the end and produces 1,234.505. Never replace the app's rAF.
      for (let round = 1; round <= 20; round++) {
        await check(field, id + '-race-' + round, async () => {
          await field.fill(''); await frame();
          await field.evaluate(el => {
            const move = event => {
              if (event.target !== el) return;
              el.setSelectionRange(1, 1);
              document.removeEventListener('input', move);
            };
            document.addEventListener('input', move);
          });
          await field.fill('1,234.50');
          await frame();
          assert.equal(await field.evaluate(el => el.selectionStart), 1, 'new selection must survive the next frame');
          await field.press('5');
        }, '15,234.50', 2);
      }
      console.log('PASS', id, '9 edit cases + 20 race repetitions');
    }
    assert.deepEqual(errors, []);
    console.log(results.filter(r => r.pass).length + ' caret cases passed; no runtime errors');
  } finally {
    await fs.writeFile(path.join(out, 'results.json'), JSON.stringify({ url, results, errors }, null, 2));
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });

