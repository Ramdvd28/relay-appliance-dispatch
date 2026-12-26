// Run only against the local synthetic demo.
const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
(async () => {
  const browser = await chromium.launch({ channel: "chrome" });
  try {
    const p = await browser.newPage();
    p.setDefaultTimeout(12000);
    p.on("pageerror", (err) => {
      throw err;
    });
    await p.goto(
      process.env.RELAY_TEST === "1"
        ? "http://127.0.0.1:8187/"
        : "http://127.0.0.1:8176/",
    );
    await p.waitForSelector(".job");
    for (const [width, height] of [
      [1440, 900],
      [1280, 800],
      [390, 844],
    ]) {
      await p.setViewportSize({ width, height });
      await p.evaluate(() => document.fonts.ready);
      assert(await p.evaluate(() => document.body.scrollWidth <= innerWidth));
      await p.screenshot({ path: "board-" + width + ".png", fullPage: true });
    }
    await p.selectOption("#crew", "2");
    await p.click('.job[data-id="2"]');
    await p.fill("#key", "7");
    await p.click(".primary");
    await p.waitForSelector("#history details");
    assert.match(await p.innerText("#history"), /Invalid key/);
    await p.click("#back");
    await p.click("#find");
    await p.fill("#search", "Domlur");
    assert.equal(await p.locator(".entry").count(), 2);
    await p.click('[data-tab="-1"]');
    await p.setViewportSize({ width: 1440, height: 900 });
    await p.click('.job[data-id="3"]');
    await p.fill("#text", "Inspection fee?");
    await p.click(".primary");
    await p.waitForSelector("#history pre");
    assert.match(await p.innerText("#history"), /299/);
    await p.click('[data-tab="1"]');
    assert.equal(await p.locator(".entry").count(), 4);
    await p.click('[data-tab="-1"]');
    await p.click('.job[data-id="1"]');
    await p.click('[data-key="2"]');
    await p.fill("#text", "Actually please keep my booking");
    await p.click(".primary");
    await p.waitForSelector("#history details");
    assert.match(await p.innerText("#panel"), /Do not dispatch/);
    await p.click('.job[data-id="4"]');
    await p.fill("#text", "Inspection fee and warranty?");
    await p.click(".primary");
    await p.waitForSelector("#history pre");
    assert.match(await p.innerText("#history"), /don’t know/);
    await p.click('[data-tab="2"]');
    assert.equal(await p.locator(".entry").count(), 2);
    console.log("Browser checks passed");
  } finally {
    await browser.close();
  }
})().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
