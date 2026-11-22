const { chromium } = require('playwright');
const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const url = process.env.ADLENS_TEST_URL || 'http://127.0.0.1:5175';
const out = process.env.ADLENS_QA_DIR || path.join(require('node:os').tmpdir(), 'adlens-privacy');
(async () => {
  await fs.mkdir(out, { recursive: true });
  const browser = await chromium.launch({ channel: 'chrome', headless: true });
  const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
  const requests = [], errors = [], results = [];
  page.on('request', r => requests.push({ host: new URL(r.url()).hostname, method: r.method(), type: r.resourceType() }));
  page.on('pageerror', e => errors.push(e.message));
  const pass = x => { results.push(x); console.log('PASS privacy', x); };
  try {
    if (process.env.ADLENS_TEST_AUTH_URL) await page.goto(process.env.ADLENS_TEST_AUTH_URL);
    const response = await page.goto(url + '/privacy');
    assert.equal(response.status(), 200);
    await page.getByRole('heading', { name: '개인정보처리방침', exact: true }).waitFor();
    assert.equal(await page.getByTestId('privacy-draft').count(), 1);
    assert.equal(await page.locator('html').getAttribute('lang'), 'ko');
    assert.equal(await page.title(), '개인정보처리방침 | AdLens');
    assert.equal(await page.locator('meta[name="robots"]').getAttribute('content'), 'noindex, nofollow');
    assert.equal(await page.locator('meta[name="google-adsense-account"]').count(), 0);
    await page.reload(); await page.getByTestId('privacy-page').waitFor();
    pass('direct URL, reload, draft indicator and noindex');
    const links = await page.getByTestId('privacy-page').locator('a[href^="https:"]').evaluateAll(els => els.map(x => x.href));
    for (const required of ['https://vercel.com/legal/privacy-notice', 'https://privacy.kisa.or.kr/']) assert.ok(links.includes(required));
    assert.ok(links.some(x => x.includes('bbscttNo=20885') && !x.includes('amp;')));
    assert.equal(await page.locator('nav[aria-label="개인정보처리방침 목차"] a').count(), 12);
    assert.equal(await page.locator('section[id^="privacy-"]').count(), 12);
    assert.equal(await page.locator('#privacy-10 dd').nth(0).innerText(), '개인 운영');
    assert.equal(await page.locator('#privacy-10 dd').nth(1).innerText(), '황성민');
    assert.equal(await page.locator('#privacy-10 dd').nth(2).innerText(), '황성민 (운영자)');
    const email = page.getByTestId('privacy-page').getByRole('link', { name: 'crazy2413@naver.com', exact: true });
    assert.equal(await email.getAttribute('href'), 'mailto:crazy2413@naver.com');
    assert.equal(await email.isVisible(), true);
    assert.ok(await page.getByRole('heading', { name: '9. 개인정보의 안전성 확보 조치' }).count());
    assert.ok(await page.getByRole('heading', { name: '11. 권익침해 구제 방법' }).count());
    // Verify the native mailto link without launching or sending through a user's mail app.
    assert.equal(await email.evaluate(el => el.tagName), 'A');
    pass('official privacy links, confirmed operator/officer and mailto contact');
    assert.match(await page.getByTestId('inquiry-purpose').innerText(), /권리행사 요청.*기능 오류·기술적 문제/);
    assert.match(await page.getByTestId('inquiry-data').innerText(), /회신 이메일 주소.*자발적으로 첨부.*최소한의 확인정보/);
    assert.match(await page.getByTestId('inquiry-retention').innerText(), /목적을 달성하면 지체 없이 삭제/);
    assert.match(await page.getByTestId('inquiry-deletion').innerText(), /받은편지함·보낸편지함·휴지통/);
    assert.match(await page.getByTestId('inquiry-deletion').innerText(), /제공업체 자체 기록까지.*직접 삭제할 수 있다는 의미는 아닙니다/);
    assert.equal(await page.getByTestId('inquiry-procedure').locator('li').count(), 5);
    assert.equal(await page.getByTestId('inquiry-deadlines').locator('li').count(), 4);
    const policy = await page.getByTestId('privacy-page').innerText();
    assert.match(policy, /localStorage를 원격으로 열람·수정·삭제·복구할 수 없습니다/);
    assert.match(policy, /목적별 법적 처리근거는 별도로 검토 중/);
    assert.match(policy, /일반 기능 오류 문의에 위 권리행사 기한을 일괄 적용하지 않습니다/);
    assert.match(policy, /자동 전달하지 않으며.*별도로 다운로드하거나 별도 백업을 사용하지 않습니다/);
    assert.doesNotMatch(policy, /AdSense|향후 광고|맞춤형 광고 쿠키|CMP/);
    assert.doesNotMatch(policy, /세부 처리 절차는 정식 공개 전에 확정합니다/);
    pass('approved inquiry purpose, minimum data, retention/deletion, manual rights procedure and unresolved legal basis');
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      for (const a of await page.locator('nav[aria-label="개인정보처리방침 목차"] a').all()) {
        assert.ok((await a.boundingBox()).width <= width);
      }
      await page.screenshot({ path: path.join(out, 'privacy-' + width + '.png'), fullPage: true });
    }
    pass('360/768/1280 privacy layout');
    for (const route of ['/', '/input', '/dashboard', '/diagnosis', '/simulation', '/campaigns', '/compare', '/privacy']) {
      await page.goto(url + route);
      const footer = page.locator('footer').getByRole('link', { name: '개인정보처리방침', exact: true });
      const contact = page.getByTestId('footer-contact-link');
      assert.equal(await contact.getAttribute('href'), 'mailto:crazy2413@naver.com');
      assert.equal(await contact.innerText(), 'crazy2413@naver.com');
      assert.ok(await contact.isVisible());
      for (const width of [360, 768, 1280]) {
        await page.setViewportSize({ width, height: 900 });
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.ok(await contact.isVisible());
      }
      await page.setViewportSize({ width: 1280, height: 900 });
      await footer.click(); await page.getByTestId('privacy-page').waitFor();
      assert.equal(new URL(page.url()).pathname, '/privacy');
    }
    pass('footer privacy and mailto links from all eight routes; responsive widths');
    await page.goto(url + '/input'); await page.getByTestId('button-fill-sample').click(); await page.getByTestId('button-submit-analysis').click();
    const before = await page.evaluate(() => ({ ...localStorage }));
    await page.goto(url + '/privacy'); await page.getByTestId('privacy-page').waitFor();
    assert.deepEqual(await page.evaluate(() => ({ ...localStorage })), before);
    assert.equal(await page.getByTestId('analysis-selection').count(), 0);
    assert.equal(await page.evaluate(() => sessionStorage.length), 0);
    pass('privacy navigation preserves existing storage and hides campaign context');
    const ads = await page.request.get(url + '/ads.txt');
    assert.equal(ads.status(), 200); assert.match(ads.headers()['content-type'], /text\/plain/);
    assert.match(await ads.text(), /^# AdLens:/); assert.doesNotMatch(await ads.text(), /pub-|<html/i);
    const robots = await page.request.get(url + '/robots.txt'); assert.match(await robots.text(), /Allow: \//);
    pass('ads.txt plain text comment only; robots accessible');
    assert.equal(await page.locator('script[src*="adsbygoogle"]').count(), 0);
    assert.deepEqual(requests.filter(r => /fonts\.(googleapis|gstatic)\.com|googlesyndication|doubleclick|google-analytics|fundingchoices/.test(r.host)), []);
    assert.ok(await page.getByText('개인정보 관련 문의를 받는 네이버 메일 계정에는 2단계 인증을 적용했습니다.', { exact: false }).count());
    assert.deepEqual(errors, []);
    pass('no ads/analytics/CMP network calls or browser errors');
  } catch (e) { await page.screenshot({ path: path.join(out, 'failure.png'), fullPage: true }); throw e; }
  finally { await fs.writeFile(path.join(out, 'privacy-results.json'), JSON.stringify({ results, requests, errors }, null, 2)); await browser.close(); }
})().catch(e => { console.error(e); process.exitCode = 1; });

