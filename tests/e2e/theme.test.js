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

test('light theme applies reading tokens', async () => {
  const { page, close } = await openFixture(browser, 'article.html', { content: false });
  try {
    await page.evaluate(() => {
      BWLib.applySettings(document.documentElement, { theme: 'light', width: 980, size: 'm' });
    });
    const styles = await page.evaluate(() => {
      const body = getComputedStyle(document.body);
      const h1 = getComputedStyle(document.querySelector('#firstHeading'));
      const p = getComputedStyle(document.querySelector('#mw-content-text p'));
      return {
        bg: body.backgroundColor,
        color: body.color,
        h1Font: h1.fontFamily,
        pSize: p.fontSize,
        pLine: p.lineHeight,
      };
    });
    assert.equal(styles.bg, 'rgb(255, 255, 255)');
    assert.equal(styles.color, 'rgb(33, 33, 36)');
    assert.ok(styles.h1Font.includes('BW Display'), styles.h1Font);
    assert.equal(styles.pSize, '17.5px');
    assert.equal(styles.pLine, '26.25px');
  } finally {
    await close();
  }
});

test('dark theme switches surfaces and text', async () => {
  const { page, close } = await openFixture(browser, 'article.html', { content: false });
  try {
    await page.evaluate(() => {
      BWLib.applySettings(document.documentElement, { theme: 'dark', width: 980, size: 'm' });
    });
    const styles = await page.evaluate(() => ({
      bg: getComputedStyle(document.body).backgroundColor,
      color: getComputedStyle(document.body).color,
    }));
    assert.equal(styles.bg, 'rgb(33, 33, 36)');
    assert.equal(styles.color, 'rgb(240, 240, 247)');
  } finally {
    await close();
  }
});

test('auto theme follows prefers-color-scheme without flash', async () => {
  const { page, close } = await openFixture(browser, 'article.html', { content: false, colorScheme: 'dark' });
  try {
    await page.evaluate(() => {
      BWLib.applySettings(document.documentElement, { theme: 'auto', width: 980, size: 'm' });
    });
    assert.equal(await page.evaluate(() => getComputedStyle(document.body).backgroundColor), 'rgb(33, 33, 36)');
  } finally {
    await close();
  }
});

test('fresh install defaults to auto theme', async () => {
  const { page, close } = await openFixture(browser, 'article.html');
  try {
    await page.waitForTimeout(100);
    assert.equal(await page.evaluate(() => document.documentElement.getAttribute('data-bw-theme')), 'auto');
  } finally {
    await close();
  }
});

test('text size setting scales the reading font', async () => {
  const { page, close } = await openFixture(browser, 'article.html', { content: false });
  try {
    await page.evaluate(() => {
      BWLib.applySettings(document.documentElement, { theme: 'light', width: 980, size: 'l' });
    });
    assert.equal(await page.evaluate(() => getComputedStyle(document.querySelector('#mw-content-text p')).fontSize), '20px');
  } finally {
    await close();
  }
});
