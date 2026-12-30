const test = require('node:test');
const assert = require('node:assert');
const { launch, openFixture } = require('../helpers/browser');

let browser;
test.before(async () => {
  browser = await launch();
});
test.after(async () => {
  await browser.close();
});

test('reading fonts are bundled and no remote font is requested', async () => {
  const { page, close } = await openFixture(browser, 'article.html');
  try {
    const external = [];
    page.on('request', (req) => {
      const url = req.url();
      if (/(fonts\.googleapis\.com|fonts\.gstatic\.com|use\.typekit)/.test(url)) external.push(url);
    });

    await page.waitForTimeout(300);
    const loaded = await page.evaluate(async () => {
      await document.fonts.ready;
      return {
        check: document.fonts.check('500 44px "BW Display"'),
        faces: [...document.fonts].filter((f) => /^"?BW (Text|Display)"?$/.test(f.family)).length,
      };
    });

    assert.equal(loaded.check, true);
    assert.ok(loaded.faces === 9, `faces ${loaded.faces}`);
    assert.deepEqual(external, []);
  } finally {
    await close();
  }
});
