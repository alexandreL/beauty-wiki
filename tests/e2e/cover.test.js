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

test('cover is inserted between the title and the lead paragraph', async () => {
  const { page, close } = await openFixture(browser, 'article.html');
  try {
    const state = await page.evaluate(() => {
      const cover = document.querySelector('figure.bw-cover');
      const img = cover && cover.querySelector('img');
      const h1 = document.querySelector('#firstHeading');
      const firstP = document.querySelector('.mw-parser-output p');
      const rect = cover && cover.getBoundingClientRect();
      return {
        exists: !!cover,
        src: img && img.src,
        inContent: !!(cover && cover.closest('#mw-content-text > .mw-parser-output')),
        visible: !!(cover && cover.offsetParent !== null),
        afterTitle: !!(cover && h1 && (h1.compareDocumentPosition(cover) & Node.DOCUMENT_POSITION_FOLLOWING)),
        beforeLead: !!(cover && firstP && (cover.compareDocumentPosition(firstP) & Node.DOCUMENT_POSITION_FOLLOWING)),
        width: rect && Math.round(rect.width),
        height: rect && Math.round(rect.height),
      };
    });
    assert.equal(state.exists, true);
    assert.ok(state.src.includes('/1280px-'), state.src);
    assert.ok(state.src.endsWith('?utm_source=test'), state.src);
    assert.equal(state.inContent, true);
    assert.equal(state.visible, true);
    assert.equal(state.afterTitle, true);
    assert.equal(state.beforeLead, true);
    assert.equal(state.width, 980);
    assert.ok(Math.abs(state.height - state.width * 7 / 16) <= 2, `height ${state.height}`);
  } finally {
    await close();
  }
});

test('no cover and no empty box when the article has no image', async () => {
  const { page, close } = await openFixture(browser, 'article-noimage.html');
  try {
    const state = await page.evaluate(() => ({
      covers: document.querySelectorAll('figure.bw-cover').length,
      pick: BWLib.pickCoverImage(document, location.href),
    }));
    assert.equal(state.covers, 0);
    assert.equal(state.pick, null);
  } finally {
    await close();
  }
});

const PORTRAIT = '<table class="infobox"><tbody><tr><td><img src="https://thumb.wikimedia.org/a/thumb/1/1a/P.jpg/250px-P.jpg" width="250" height="330" alt="Portrait"></td></tr></tbody></table>';
const GEO = '<span id="coordinates"><a href="/wiki/Special:Map/x"><span class="geo">45.76; 4.83</span></a></span>';

async function coverFor(infobox, viewport) {
  const { page, close } = await openFixture(browser, 'article-noimage.html', { viewport, content: false });
  try {
    await page.evaluate((html) => document.querySelector('.mw-parser-output').insertAdjacentHTML('afterbegin', html), infobox);
    await page.addScriptTag({ path: require('node:path').join(__dirname, '../../src/content.js') });
    return await page.evaluate(() => {
      const cover = document.querySelector('figure.bw-cover');
      const map = cover.querySelector('.bw-cover__pane--map img');
      return { display: getComputedStyle(cover).display, map: map && map.src, tab: !!document.querySelector('.bw-tab--map') };
    });
  } finally {
    await close();
  }
}

test('a portrait is only shown full width on phones', async () => {
  assert.equal((await coverFor(PORTRAIT, { width: 1440, height: 900 })).display, 'none');
  assert.equal((await coverFor(PORTRAIT, { width: 390, height: 844 })).display, 'flex');
});

test('a located subject gets a map next to its image', async () => {
  const cover = await coverFor(GEO + PORTRAIT, { width: 1440, height: 900 });
  assert.equal(cover.display, 'flex');
  assert.match(cover.map, /^https:\/\/maps\.wikimedia\.org\/img\/osm-intl,9,45\.76,4\.83,/);
  assert.equal(cover.tab, true);
});
