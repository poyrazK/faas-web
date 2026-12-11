// Run with Playwright from your test workspace; no Gregale key in the browser.
const assert = require('node:assert/strict');
const { chromium } = require(process.env.PLAYWRIGHT_MODULE || 'playwright');

(async () => {
  const url = new URL(process.argv[2]);
  const browser = await chromium.launch(process.env.CHROMIUM_BIN ? { executablePath: process.env.CHROMIUM_BIN } : {});
  const first = await browser.newContext();
  const second = await browser.newContext();
  try {
    const pages = await Promise.all([first.newPage(), second.newPage()]);
    const frameCounts = [0, 0];
    for (const [index, page] of pages.entries()) {
      page.on('websocket', ws => {
        if (new URL(ws.url()).pathname === '/live/websocket') {
          ws.on('framereceived', () => frameCounts[index]++);
        }
      });
      assert.equal((await page.goto(url.href, { timeout: 30000 })).status(), 200);
      await page.locator('main[data-connected="true"]').waitFor({ timeout: 15000 });
    }
    assert.ok(frameCounts.every(count => count > 0), 'both tabs must use LiveView WebSockets');
    const before = Number(await pages[0].locator('#counter').textContent());
    assert.ok(Number.isSafeInteger(before) && before < 1000000);
    assert.equal(Number(await pages[1].locator('#counter').textContent()), before);
    const priorFrames = frameCounts[1];
    await pages[0].locator('#increment').click();
    for (const page of pages) {
      await page.waitForFunction(expected =>
        document.getElementById('counter')?.textContent.trim() === String(expected), before + 1,
        { timeout: 10000 });
    }
    assert.ok(frameCounts[1] > priorFrames, 'the untouched tab must receive a frame');
    await pages[1].reload();
    await pages[1].waitForFunction(expected =>
      document.getElementById('counter')?.textContent.trim() === String(expected), before + 1,
      { timeout: 10000 });
    console.log(JSON.stringify({ before, after: before + 1, otherTabWebSocket: true, survivedReload: true }));
  } finally {
    await browser.close();
  }
})().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
