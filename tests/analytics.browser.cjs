const assert = require('node:assert/strict');
const fs = require('node:fs/promises');
const path = require('node:path');
const puppeteer = require('puppeteer');

const root = path.resolve(__dirname, '..');
const types = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.css': 'text/css; charset=utf-8' };

async function openPage(browser, viewport) {
  const page = await browser.newPage();
  await page.setViewport(viewport);
  await page.setRequestInterception(true);
  page.on('request', async request => {
    try {
      const url = new URL(request.url());
      if (!['elainecc.com', 'localhost'].includes(url.hostname)) return await request.abort();
      const pathname = decodeURIComponent(url.pathname);
      const file = path.resolve(root, '.' + (pathname === '/' ? '/index.html' : pathname));
      const type = types[path.extname(file)];
      if (!file.startsWith(root + path.sep) || !type) return await request.abort();
      const body = await fs.readFile(file);
      await request.respond({ status: 200, contentType: type, body });
    } catch {
      if (!request.isInterceptResolutionHandled()) await request.abort().catch(() => {});
    }
  });
  return page;
}

async function events(page) {
  return page.evaluate(() => (window.dataLayer || []).map(item => Array.from(item)));
}

async function clickWithoutNavigation(page, selector, mobile) {
  await page.evaluate(() => {
    if (window.__preventAnalyticsTestNavigation) return;
    window.__preventAnalyticsTestNavigation = true;
    window.addEventListener('click', event => {
      if (event.target.closest('a[href]')) event.preventDefault();
    }, true);
  });
  // Mobile viewport checks activate the rendered link directly. Chrome's
  // emulated touch coordinates can drift on this long, lazy-loaded page.
  if (mobile) await page.$eval(selector, link => link.click());
  else await page.click(selector);
}

async function main() {
  const browser = await puppeteer.launch({
    executablePath: process.env.PUPPETEER_EXECUTABLE_PATH || undefined,
    headless: true,
    args: ['--no-sandbox', '--disable-setuid-sandbox']
  });
  const viewports = [
    { width: 1440, height: 900, isMobile: false, hasTouch: false },
    { width: 390, height: 844, deviceScaleFactor: 2, isMobile: true, hasTouch: true }
  ];
  const ids = ['project-1795402546804', 'project-1795626392072'];
  try {
    for (const viewport of viewports) {
      const page = await openPage(browser, viewport);
      for (const id of ids) {
        await page.goto('https://elainecc.com/work-template.html?project=' + id + '&utm_source=linkedin&utm_medium=social&utm_campaign=portfolio&utm_content=profile&email=private%40example.com#private%40example.com', { waitUntil: 'domcontentloaded' });
        let log = await events(page);
        const named = name => log.filter(item => item[0] === 'event' && item[1] === name);
        assert.equal(named('project_view').length, 1, id + ' project view');
        assert.equal(named('project_view')[0][2].project_slug, id);
        const configs = log.filter(item => item[0] === 'config');
        assert.equal(configs.length, 1);
        assert.equal(configs[0][1], 'G-KENVXXSRHL');
        const location = new URL(configs[0][2].page_location);
        assert.deepEqual(Object.fromEntries(location.searchParams), {
          project: id,
          utm_source: 'linkedin',
          utm_medium: 'social',
          utm_campaign: 'portfolio',
          utm_content: 'profile'
        });
        assert.equal(location.hash, '');
        assert.ok(!JSON.stringify(log).includes('private@example.com'));
        assert.equal(named('page_view').length, 0, 'page_view belongs to config');
        await clickWithoutNavigation(page, 'footer a[href^="mailto:"]', viewport.isMobile);
        await clickWithoutNavigation(page, 'footer a[href*="linkedin.com"]', viewport.isMobile);
        await page.evaluate(() => {
          const link = document.createElement('a');
          link.href = '/resume.pdf';
          link.textContent = 'Resume';
          link.dataset.analyticsResume = '';
          document.querySelector('footer').appendChild(link);
        });
        await clickWithoutNavigation(page, '[data-analytics-resume]', viewport.isMobile);
        log = await events(page);
        assert.equal(named('contact_click').length, 2);
        assert.deepEqual(named('contact_click').map(item => item[2].contact_method), ['email', 'linkedin']);
        for (const item of named('contact_click')) {
          assert.equal(item[2].project_slug, id);
          assert.equal(item[2].cta_location, 'project_footer');
        }
        assert.equal(named('resume_click').length, 1);
        assert.equal(named('resume_click')[0][2].project_slug, id);
        assert.equal(named('resume_click')[0][2].cta_location, 'project_footer');
        assert.equal(named('project_view').length, 1);
      }
      await page.goto('https://elainecc.com/work-template.html?project=' + ids[0] + '&preview=1', { waitUntil: 'domcontentloaded' });
      assert.equal((await events(page)).length, 0, 'preview must not initialize GA');
      await page.goto('http://localhost/work-template.html?project=' + ids[0], { waitUntil: 'domcontentloaded' });
      assert.equal((await events(page)).length, 0, 'localhost must not initialize GA');
      await page.goto('https://elainecc.com/work-template.html?project=missing', { waitUntil: 'domcontentloaded' });
      assert.equal((await events(page)).filter(item => item[0] === 'event' && item[1] === 'project_view').length, 0);
      await page.goto('https://elainecc.com/about.html', { waitUntil: 'domcontentloaded' });
      await clickWithoutNavigation(page, 'footer a[href^="mailto:"]', viewport.isMobile);
      const contact = (await events(page)).filter(item => item[0] === 'event' && item[1] === 'contact_click');
      assert.equal(contact.length, 1);
      assert.equal(contact[0][2].cta_location, 'site_footer');
      assert.equal(contact[0][2].project_slug, undefined);
      await page.close();
      console.log((viewport.isMobile ? 'Mobile' : 'Desktop') + ' analytics checks passed');
    }
  } finally {
    await browser.close();
  }
}
main().catch(error => { console.error(error); process.exitCode = 1; });
