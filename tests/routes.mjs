import { chromium } from "playwright-core";
import assert from "node:assert/strict";
const base = process.env.SITE_URL;
assert(/^http:\/\/(127\.0\.0\.1|localhost):\d+$/.test(base));
const b = await chromium.launch({ channel: "chrome" });
try {
  const p = await b.newPage({ baseURL: base });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (e) => {
    console.log(e.message.slice(0, 180));
    errors.push(e.message);
  });
  p.on("console", (m) => {
    if (m.type() === "error") console.log(m.text().slice(0, 160));
  });
  const old = await p.request.get("/?topic=technology", { maxRedirects: 0 });
  assert.equal(old.status(), 301);
  assert.equal(old.headers().location, "/category/technology");
  await p.goto("/");
  await p.evaluate(() => (window.routeCheck = true));
  await p.locator('.filters a[href="/category/technology"]').click();
  await p.waitForURL("**/category/technology");
  assert.equal(await p.locator(".filters .on").innerText(), "Technology");
  assert.equal(
    await p.locator("link[rel=canonical]").getAttribute("href"),
    p.url(),
  );
  await p.locator('.top nav a[href="/trending"]').click();
  await p.waitForURL("**/trending");
  await p
    .locator("h1")
    .getByText("Trending")
    .or(p.locator('h1:text-is("Trending")'))
    .first()
    .waitFor();
  await p.locator("main a.card").first().click();
  await p.waitForURL("**/blog/*");
  await p.locator("article").waitFor();
  assert.equal(
    await p.locator("link[rel=canonical]").getAttribute("href"),
    p.url(),
  );
  await p.getByText("Copy link", { exact: true }).waitFor();
  await p.goBack();
  await p.waitForURL("**/trending");
  await p.goForward();
  await p.locator("article").waitFor();
  await p.getByText("Copy link", { exact: true }).waitFor();
  await p.locator(".top nav input").fill("index");
  await p.locator(".top nav input").press("Enter");
  await p.waitForURL("**/search?q=index");
  await p.locator("main a.pill").getByText("Date").click();
  await p.waitForURL("**/*filter=Date*");
  await p.locator('footer a[href="/about"]').click();
  await p.waitForURL("**/about");
  await p.locator(".top a.primary").click();
  await p.waitForURL("**/login#join");
  assert(await p.evaluate(() => window.routeCheck), "Document reloaded");
  assert.equal(await p.locator("h1").count(), 1);
  await p.goto("/admin/posts");
  await p.waitForURL("**/login");
  assert.equal((await p.goto("/missing-path")).status(), 404);
  assert.equal(errors.length, 0);
  console.log(
    "SPA navigation, metadata, history, filters, signup link, protected routes, 404 passed",
  );
} finally {
  await b.close();
}
