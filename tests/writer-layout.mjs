import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomUUID } from "node:crypto";
import { PrismaClient } from "@prisma/client";
import assert from "node:assert/strict";
const base = "http://127.0.0.1:34176",
  email = randomUUID() + "@example.test";
assert(process.env.DATABASE_URL.startsWith("mongodb://127.0.0.1:"));
const db = new PrismaClient();
const server = spawn(process.execPath, ["--import", "tsx", "server.tsx"], {
  windowsHide: true,
  env: {
    ...process.env,
    SITE_URL: base,
    PORT: "34176",
    DEMO: "true",
    SMTP_URL: "",
    GMAIL_APP_PASSWORD: "",
    MAIL_FROM: "",
  },
});
server.stderr.pipe(process.stderr);
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Server did not start");
    }),
  ]);
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ baseURL: base, deviceScaleFactor: 0.65 });
  p.setDefaultTimeout(6000);
  await p.goto("/login");
  await p.locator("#join input[name=name]").fill("Aarav Shah");
  await p.locator("#join input[name=email]").fill(email);
  await p.locator("#join input[name=password]").fill(randomUUID());
  await p.locator("#join button[value=signup]").click();
  await p.waitForURL("**/writer");
  await p.locator(".empty-posts").waitFor();
  for (const width of [1440, 768, 390]) {
    await p.setViewportSize({ width, height: 900 });
    await p.evaluate(() => document.fonts.ready);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    );
    assert(
      await p.evaluate(
        () =>
          Math.abs(
            document.querySelector("main").getBoundingClientRect().left -
              document.querySelector(".footer-content").getBoundingClientRect()
                .left,
          ) < 1,
      ),
    );
    await p.screenshot({
      path: "preview-writer-" + width + ".png",
      fullPage: true,
    });
  }
  await p.getByText("Start writing", { exact: true }).click();
  await p.locator(".tiptap").waitFor();
  for (const [value, count] of [
    ["One", 1],
    ["  A  title here! ", 3],
    ["મારી નવી વાર્તા", 3],
    ["आज की कहानी", 3],
    ["", 0],
    ["A weekend by train", 4],
  ]) {
    await p.locator("[name=title]").fill(value);
    if (value.trim())
      assert.equal(
        await p.locator("[data-slug]").textContent(),
        "/blog/" +
          value.trim().replace("!", "").replace(/ +/g, "-").toLowerCase(),
      );
    assert(
      (await p.locator("#title-count").textContent()).startsWith(
        count + " word",
      ),
      value,
    );
  }
  await p.locator(".tiptap").fill("One two three four five.");
  await p.getByText("5 words", { exact: true }).first().waitFor();
  assert(
    (await p.locator("aside.box").textContent()).includes("18/60 characters"),
  );
  await p.locator("[name=metaTitle]").fill("Train");
  assert(
    (await p.locator("aside.box").textContent()).includes("5/60 characters"),
  );
  await p.setViewportSize({ width: 1440, height: 1000 });
  await p.screenshot({ path: "preview-editor.png", fullPage: true });
  await p.locator("[name=categoryId]").selectOption({ label: "Technology" });
  await p.locator("button[value=draft]").click();
  await p.waitForURL("**/writer/posts");
  await p.locator(".panel nav a").first().click();
  await p.locator(".activity-link").waitFor();
  await p.locator('.writer-stats a[href*="status=draft"]').click();
  await p.getByText("Edit", { exact: true }).click();
  await p.locator(".tiptap").waitFor();
  assert.equal(await p.locator(".body-count output").textContent(), "5 words");
  const original = await db.post.findUniqueOrThrow({
    where: { slug: "a-weekend-by-train" },
  });
  assert.equal(
    await p.locator("[data-slug]").textContent(),
    "/blog/" + original.slug,
  );
  const duplicate = await p.request.post("/api/action", {
    headers: { origin: base },
    form: {
      op: "draft",
      categoryId: original.categoryId,
      title: "A weekend by train!",
    },
  });
  assert(duplicate.ok());
  const second = await db.post.findUniqueOrThrow({
    where: { slug: original.slug + "-2" },
  });
  assert.equal(second.authorId, original.authorId);
  await db.post.update({
    where: { id: original.id },
    data: { status: "published", published: new Date() },
  });
  const article = await p.goto("/blog/" + original.slug);
  assert.equal(article.status(), 200);
  assert.equal(
    await p.locator("link[rel=canonical]").getAttribute("href"),
    base + "/blog/" + original.slug,
  );
  assert(
    (await (await p.request.get("/sitemap.xml")).text()).includes(
      "/blog/" + original.slug,
    ),
  );
  console.log(
    "Slug preview, duplicate, public URL, canonical and sitemap passed",
  );
  console.log(
    "Layout, multilingual counts, SEO fallback, saved draft and filters passed",
  );
} finally {
  await browser?.close();
  server.kill();
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    await db.post.deleteMany({ where: { authorId: user.id } });
    await db.user.delete({ where: { email } });
  }
  await db.$disconnect();
}
