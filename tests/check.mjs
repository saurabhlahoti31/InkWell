import { chromium } from "playwright-core";
import assert from "node:assert/strict";
import { PrismaClient } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
const db = new PrismaClient(),
  base = process.env.SITE_URL;
assert(
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base) &&
    process.env.SAMPLES === "true",
);
const browser = await chromium.launch({ channel: "chrome", headless: true });
const writer = await db.user.findUniqueOrThrow({
    where: { username: "mira-shah" },
  }),
  admin = await db.user.findFirstOrThrow({ where: { role: "admin" } });
const title = "Test " + randomUUID(),
  tokens = [];
async function open(u) {
  const p = await browser.newPage({ baseURL: base });
  p.setDefaultTimeout(45000);
  p.on("pageerror", (e) => console.log("PAGE", e.message.slice(0, 160)));
  if (u) {
    const key = randomUUID(),
      hash = createHash("sha256").update(key).digest("hex");
    tokens.push(hash);
    await db.token.create({
      data: {
        hash,
        kind: "session",
        uid: u.id,
        expires: new Date(Date.now() + 300000),
      },
    });
    await p.context().addCookies([{ name: "ink", value: key, url: base }]);
  }
  return p;
}
try {
  const p = await open(),
    w = await open(writer),
    a = await open(admin);
  const blog =
    "/blog/" +
    (await db.post.findFirstOrThrow({ where: { status: "published" } })).slug;
  for (const url of [
    "/",
    "/category/finance",
    "/search?q=index",
    "/author/mira-shah",
    "/contact",
    "/login",
    blog,
    "/missing-page",
  ]) {
    const res = await p.goto(url, { waitUntil: "domcontentloaded" });
    console.log(url, res.status());
    await p.locator("h1").waitFor({ state: "attached" });
    assert.equal(await p.locator("h1").count(), 1);
    for (const width of [390, 768, 1440]) {
      await p.setViewportSize({ width, height: 900 });
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        url + " overflows " + width,
      );
    }
    if (url === blog) assert((await p.locator("article time").count()) === 2);
  }
  for (const tab of [
    "",
    "posts",
    "categories",
    "pages",
    "settings",
    "media",
    "messages",
    "writers",
  ]) {
    const res = await a.goto("/admin/" + tab, {
      waitUntil: "domcontentloaded",
    });
    assert.equal(res.status(), 200);
    await a.locator("h1").waitFor({ state: "attached" });
    assert.equal(await a.locator("h1").count(), 1, tab);
  }
  await w.goto("/writer/editor");
  await w.locator(".tiptap").fill("This is a test article.");
  await w.locator("[name=title]").fill(title);
  await w.locator("[name=categoryId]").selectOption({ label: "Technology" });
  await w.locator("[name=excerpt]").fill("Test excerpt");
  async function submit() {
    await w.locator("[name=original]").check();
    await w.getByText("Submit for Review", { exact: true }).click();
    await w.waitForURL("**/writer/posts");
  }
  await submit();
  const row = (x) => x.locator("tr").filter({ hasText: title });
  async function review() {
    await a.goto("/admin/posts");
    await row(a).getByText("Review", { exact: true }).click();
  }
  await review();
  await a.locator("dialog[open] textarea").fill("Add more detail");
  await a.locator("dialog[open] button[value=reject]").click();
  await row(a).getByText("Rejected").waitFor();
  await w.reload();
  await row(w).getByText("View feedback").click();
  await w.getByText("Add more detail").waitFor();
  await w.keyboard.press("Escape");
  await row(w).getByText("Edit").click();
  await w.locator(".tiptap").fill("This is the revised body.");
  await submit();
  await review();
  await a.locator("dialog[open] button[value=approve]").click();
  await row(a).getByText("Published").waitFor();
  const post = await db.post.findFirstOrThrow({
    where: { title, status: "published" },
  });
  assert(
    (await (await p.request.get("/sitemap.xml")).text()).includes(post.slug),
  );
  console.log("Moderation and sitemap passed");
} finally {
  await browser.close();
  await db.post.deleteMany({ where: { title, authorId: writer.id } });
  await db.token.deleteMany({ where: { hash: { in: tokens } } });
  await db.$disconnect();
}
