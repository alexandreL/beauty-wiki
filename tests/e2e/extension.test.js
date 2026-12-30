const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const os = require('node:os');
const path = require('node:path');
const { chromium } = require('playwright');
const { ROOT } = require('../helpers/browser');

// Les autres suites injectent CSS et JS dans la page. Celle-ci charge l'extension
// elle-même : seule façon de voir une ressource introuvable ou un script isolé.
// Chrome stable ignore --load-extension, il faut le Chromium de Playwright.
const executable = process.env.BW_CHROMIUM || chromium.executablePath();
const skip = fs.existsSync(executable) ? false : 'Chromium absent : npx playwright install chromium';

test('the loaded extension styles the page and serves its own fonts', { skip }, async () => {
  const profile = fs.mkdtempSync(path.join(os.tmpdir(), 'bw-'));
  const context = await chromium.launchPersistentContext(profile, {
    executablePath: executable,
    headless: false,
    args: ['--headless=new', `--disable-extensions-except=${ROOT}`, `--load-extension=${ROOT}`],
  });
  try {
    const html = fs.readFileSync(path.join(ROOT, 'tests/fixtures/article.html'), 'utf8');
    await context.route(/^https:\/\//, (route) => {
      if (route.request().resourceType() !== 'document') return route.abort();
      return route.fulfill({ status: 200, contentType: 'text/html; charset=utf-8', body: html });
    });
    const page = await context.newPage();
    await page.goto('https://fr.wikipedia.org/wiki/Paris');
    await page.waitForSelector('.bw-toc');

    const state = await page.evaluate(async () => {
      await document.fonts.load("500 40px 'BW Display'", 'Paris');
      await document.fonts.load("400 17px 'BW Text'", 'Paris');
      return {
        loaded: [...document.fonts].filter((font) => font.status === 'loaded').map((font) => font.family),
        failed: [...document.fonts].filter((font) => font.status === 'error').length,
        kind: document.documentElement.getAttribute('data-bw-kind'),
      };
    });
    assert.equal(state.kind, 'article');
    assert.equal(state.failed, 0);
    assert.ok(state.loaded.includes('BW Display'), state.loaded.join());
    assert.ok(state.loaded.includes('BW Text'), state.loaded.join());
  } finally {
    await context.close();
  }
});
