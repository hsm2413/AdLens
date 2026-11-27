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
    for (const required of ['https://vercel.com/legal/privacy-notice', 'https://datarequest.vercel.com/', 'https://policy.naver.com/rules/privacy.html', 'https://help.naver.com/', 'https://privacy.kisa.or.kr/', 'https://www.kopico.go.kr/']) assert.ok(links.includes(required));
    assert.ok(links.some(x => x.includes('bbscttNo=20885') && !x.includes('amp;')));
    assert.equal(await page.locator('#privacy-10 dd').nth(0).innerText(), '개인 운영');
    assert.equal(await page.locator('#privacy-10 dd').nth(1).innerText(), '황성민');
    assert.equal(await page.locator('#privacy-10 dd').nth(2).innerText(), '황성민 (운영자)');
    const email = page.getByTestId('privacy-page').getByRole('link', { name: 'crazy2413@naver.com', exact: true });
    assert.equal(await email.getAttribute('href'), 'mailto:crazy2413@naver.com');
    assert.equal(await email.isVisible(), true);
    // Verify the native mailto link without launching or sending through a user's mail app.
    assert.equal(await email.evaluate(el => el.tagName), 'A');
    assert.equal(await page.getByTestId('privacy-page').locator('section').count(), 12);
    const titles = ['수집 및 처리하는 개인정보 항목', '개인정보의 처리 목적', '개인정보의 보유 및 이용 기간', '개인정보의 제3자 제공', '개인정보 처리위탁 및 국외 이전', '쿠키의 설치·운영 및 거부', '정보주체의 권리와 행사 방법', '개인정보의 파기', '개인정보의 안전성 확보 조치', '개인정보 보호책임자', '권익침해 구제 방법', '개인정보처리방침의 변경'];
    assert.deepEqual(await page.getByTestId('privacy-page').locator('h2').allTextContents(), titles.map((t, i) => (i + 1) + '. ' + t));
    for (let i = 1; i <= 12; i++) {
      await page.locator('nav[aria-label="개인정보처리방침 목차"] a').nth(i - 1).click();
      assert.equal(new URL(page.url()).hash, '#privacy-' + i);
      const rect = await page.locator('#privacy-' + i + ' h2').boundingBox();
      const header = await page.locator('header').boundingBox();
      assert.ok(rect.y >= header.y + header.height - 1, 'anchor heading must not be hidden by header');
    }
    pass('12 ordered sections and table of contents');
    pass('official privacy links, confirmed operator/officer and mailto contact');
    assert.match(await page.getByTestId('inquiry-purpose').innerText(), /권리행사 요청.*기능 오류·기술적 문제/);
    assert.match(await page.getByTestId('inquiry-data').innerText(), /회신 이메일 주소.*자발적으로 첨부.*최소한의 확인정보/);
    assert.match(await page.getByTestId('inquiry-retention').innerText(), /목적을 달성하면 지체 없이 삭제/);
    assert.match(await page.getByTestId('inquiry-deletion').innerText(), /받은편지함·보낸편지함·휴지통/);
    assert.match(await page.getByTestId('inquiry-deletion').innerText(), /제공업체 자체 기록까지.*직접 삭제할 수 있다는 의미는 아닙니다/);
    assert.equal(await page.getByTestId('inquiry-procedure').locator('li').count(), 5);
    assert.equal(await page.getByTestId('inquiry-deadlines').locator('li').count(), 4);
    const policy = await page.getByTestId('privacy-page').innerText();
    assert.match(await page.locator('#privacy-7').innerText(), /제10항의 문의 이메일로 재검토를 요청/);
    assert.equal(await page.locator('#privacy-9').getByText('개인정보 관련 문의를 받는 네이버 메일 계정에는 2단계 인증을 적용했습니다.', { exact: false }).count(), 1);
    // The policy generator's generic terms must not override AdLens's real operation.
    assert.match(await page.locator('#privacy-2').innerText(), /광고·홍보 메시지 발송에 사용하지 않습니다/);
    assert.match(await page.locator('#privacy-4').innerText(), /집계한 분석 데이터를 외부 분석업체에 정기 전송하는 기능도 없습니다/);
    assert.match(await page.locator('#privacy-6').innerText(), /광고·방문자 분석을 위한 자체 쿠키, SDK, 픽셀은 사용하지 않으며/);
    assert.doesNotMatch(policy, /12개월|24개월|Standard Contractual Clauses|SCCs|under years of age|California resident/);
    assert.match(policy, /localStorage를 원격으로 열람·수정·삭제·복구할 수 없습니다/);
    assert.match(await page.getByTestId('inquiry-basis').innerText(), /제15조제1항제2호.*불가피한 범위.*제6호의 요건을 충족하는 범위.*최소 문의정보.*덜 침해적인 대안.*목적 달성 후 지체 없이 삭제.*요건을 충족하지 않는 정보나 문의/);
    assert.match(await page.getByTestId('inquiry-basis-limits').innerText(), /권리보다 명백히 우선.*타인의 개인정보·민감정보.*삭제.*최소 재현자료.*위탁·국외 이전 요건까지 대신하지는 않습니다/);
    assert.match(await page.getByTestId('visitor-operation-policy').innerText(), /이용자별 접속기록을 별도로 수집·관리하는 기능을 운영하지 않습니다.*Vercel이 일반적인 접속정보를 처리할 수 있습니다/);
    assert.match(await page.getByTestId('forward-operation-policy').innerText(), /앞으로도 무료·비회원.*별도 다운로드·외부 제공을 하지 않습니다.*배포 상태와 오류만.*과거 이용자나 접속기록이 전혀 없었다는 의미는 아닙니다/);
    assert.match(await page.getByTestId('privacy-draft').innerText(), /아직 시행되지 않았습니다.*위탁·국외 이전의 적용 판단.*완결되지 않았습니다/s);
    assert.doesNotMatch(policy, /공개 전 편집 메모|설정 입력 지시|Commit·Push|문자열|필드의/);
    assert.match(policy, /일반 기능 오류 문의에 위 권리행사 기한을 일괄 적용하지 않습니다/);
    assert.match(policy, /자동 전달하지 않으며.*별도로 다운로드하거나 별도 백업을 사용하지 않습니다/);
    assert.doesNotMatch(policy, /세부 처리 절차는 정식 공개 전에 확정합니다|향후 광고|AdSense|CMP|맞춤형 광고|광고 제공업체/);
    assert.match(policy, /미확정 · 정식 공개 전 확정/);
    const retention = await page.getByTestId('provider-retention').innerText();
    assert.match(retention, /업체의 공식 보유·삭제 기준.*문의정보의 보유기간으로 적용하지 않습니다.*메일함에서 삭제한 때.*백업에서 사본이 삭제되는 때는 다를 수.*종류와 처리 목적에 따라 보유 기준이 다를 수/);
    assert.match(await page.getByTestId('hosting-data-flow').innerText(), /독립적인 이용 목적의 제3자에게 별도로 제공하는 업무를 운영하지 않습니다.*직접 처리하는 접속정보.*메일 저장·전달.*외부 업체의 개인정보 처리가 없다는 뜻은 아닙니다/);
    const table = page.getByTestId('provider-table');
    assert.equal(policy.split('Vercel은 미국 및 기타 운영 지역에서 개인정보를 처리할 수 있습니다.').length - 1, 1);
    assert.match(await page.getByTestId('vercel-processing-regions').innerText(), /개인정보 수집, 처리, 이용 및 보유.*공식 개인정보 안내.*일반적인 처리지역 안내.*국외 이전 국가가 확정됐다는 의미는 아닙니다/);
    assert.equal(await table.locator('tbody tr').count(), 2);
    assert.match(await table.innerText(), /Vercel Inc.*호스팅.*네이버 주식회사.*수신·보관·회신/s);
    assert.match(await page.getByTestId('vercel-visitor-data').innerText(), /IP 주소.*IP 기반 추정 위치.*시스템 구성정보.*독립 처리 범위를 운영자 지시.*확대하지 않습니다/);
    assert.match(await page.getByTestId('provider-processing').innerText(), /해당 경로의 처리위탁은 해당하지 않습니다.*네이버 메일을 통해 수신·보관·회신.*삭제는 AdLens 운영자가 결정.*자체 계정·보안·서비스/);
    assert.match(await page.getByTestId('international-transfers').innerText(), /해당 경로의 국외 이전은 해당하지 않습니다.*직접 수집.*운영자가 보유정보.*확대하지 않습니다/);
    assert.match(await page.getByTestId('provider-review').innerText(), /위탁 관계 및 문서·관리 요건.*국외 이전.*확정되지 않았습니다.*정책 링크만으로 충족했다고 간주하지 않으며/);
    const config = require('../artifacts/adlens/config/publication.json');
    for (const field of ['processingBasis', 'providerRetention', 'thirdPartyDisclosure', 'processors', 'internationalTransfers']) {
      assert.equal(policy.split(config[field]).length - 1, 1, field + ' rendered exactly once');
    }
    for (const link of await table.locator('a').all()) assert.equal(await link.getAttribute('rel'), 'noopener noreferrer');
    assert.deepEqual(await page.locator('#privacy-1 h3').allTextContents(), ['이용자 브라우저의 광고·캠페인 정보', '이메일 문의 정보', 'Vercel 접속정보']);
    for (const fact of [
      '광고 분석용 입력 데이터는 AdLens 운영자 서버로 전송되지 않습니다.',
      '브라우저 저장소(localStorage)', '페이지 실행 메모리', '서버로 업로드하지 않습니다',
      '기기 클립보드', '회원가입·로그인 없이', 'IP 주소, 요청 주소',
      '광고·캠페인 데이터를 판매하거나 외부로 전송하지 않습니다',
      '이메일 발송 자체를 모든 개인정보 처리에 대한 동의로 간주하지 않습니다',
      'Noto Sans KR', 'Space Grotesk', 'Google Fonts 외부 서버에 요청하지 않습니다',
      'localStorage 자체를 별도로 암호화하지는 않습니다', '계정 접근자 범위',
      '법령상 별도 동의나 안내',
    ]) assert.ok(policy.includes(fact), 'preserved privacy fact: ' + fact);
    const deadlines = await page.getByTestId('inquiry-deadlines').locator('li').allTextContents();
    assert.match(deadlines[0], /10일 이내.*정당한 사유.*제한·거절/);
    assert.match(deadlines[1], /지체 없이.*10일 이내.*삭제 제한 사유와 이의제기/);
    assert.match(deadlines[2], /지체 없이.*10일 이내.*거절 사유와 이의제기/);
    assert.match(deadlines[3], /지체 없이.*법률상 예외.*지체 없이/);
    assert.match(await page.locator('#privacy-4').innerText(), /문의정보를 광고·홍보 목적으로 제공하거나 다른 이메일 주소로 자동 전달하지 않습니다/);
    assert.match(await page.locator('#privacy-9').innerText(), /AI Model Training.*OFF.*과거 공유가 소급 취소/);
    for (const phone of ['1833-6972', '118', '1301', '182']) assert.ok((await page.locator('#privacy-11').innerText()).includes(phone));
    pass('inquiry basis with limits, future operating policy, independent retention, rights procedure and incomplete provider disclosures');
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
      for (const a of await page.locator('nav[aria-label="개인정보처리방침 목차"] a').all()) {
        assert.ok((await a.boundingBox()).width <= width);
      }
      await page.screenshot({ path: path.join(out, 'privacy-' + width + '.png'), fullPage: true });
    }
    pass('360/768/1280 privacy layout');
    for (const width of [360, 768, 1280]) {
      await page.setViewportSize({ width, height: 900 });
      for (const route of ['/', '/input', '/dashboard', '/diagnosis', '/simulation', '/campaigns', '/compare', '/privacy']) {
        await page.goto(url + route);
        assert.equal(await page.locator('footer').count(), 1);
        const footer = page.locator('footer');
        const privacyLink = footer.getByRole('link', { name: '개인정보처리방침', exact: true });
        const contact = footer.getByRole('link', { name: 'crazy2413@naver.com', exact: true });
        assert.equal(await contact.getAttribute('href'), 'mailto:crazy2413@naver.com');
        assert.equal(await contact.getAttribute('onclick'), null);
        await privacyLink.focus(); await page.keyboard.press('Tab');
        assert.equal(await contact.evaluate(el => el === document.activeElement), true);
        assert.equal(await contact.evaluate(el => getComputedStyle(el).outlineStyle), 'solid');
        const box = await contact.boundingBox();
        assert.ok(box.x >= 0 && box.x + box.width <= width + 1);
        const nav = await footer.locator('nav').boundingBox();
        assert.ok(Math.abs(box.x + box.width - nav.x - nav.width) <= 1, 'contact aligns to right edge');
        if (width === 1280) {
          const brand = await footer.locator('div').boundingBox();
          assert.ok(nav.x >= brand.x + brand.width, 'desktop links to right of service info');
        }
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        if (route === '/') await page.screenshot({ path: path.join(out, 'footer-' + width + '.png') });
        // Deliberately do not activate mailto or send mail; verify its native protocol target.
        await privacyLink.click(); await page.getByTestId('privacy-page').waitFor();
        assert.equal(new URL(page.url()).pathname, '/privacy');
      }
    }
    pass('one shared footer on 8 routes at 360/768/1280; right alignment, native mailto, keyboard focus and privacy navigation');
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

