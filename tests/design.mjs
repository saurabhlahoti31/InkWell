import { routePaths } from "../app/routes.ts";
import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { randomUUID, createHash } from "node:crypto";
import { mkdirSync, writeFileSync } from "node:fs";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import sharp from "sharp";
const base = "http://127.0.0.1:34179",
  dir = "design-review";
assert(
  process.env.DATABASE_URL?.startsWith(
    "mongodb://127.0.0.1:27027/inkwell_test_install?",
  ),
);
mkdirSync(dir, { recursive: true });
const db = new PrismaClient();
const server = spawn(process.execPath, ["--import", "tsx", "server.tsx"], {
  windowsHide: true,
  env: {
    ...process.env,
    DEMO: "true",
    SITE_URL: base,
    PORT: "34179",
    MAIL_FROM: "",
    GMAIL_APP_PASSWORD: "",
    SMTP_URL: "",
  },
});
server.stderr.pipe(process.stderr);
const tokens = [],
  results = [];
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("start failed");
    }),
  ]);
  browser = await chromium.launch({ channel: "chrome" });
  const pages = {};
  for (const role of ["public", "writer", "admin"]) {
    const page = await browser.newPage({
      baseURL: base,
      viewport: { width: 1440, height: 960 },
      deviceScaleFactor: 0.6,
    });
    pages[role] = page;
    page.setDefaultTimeout(6000);
    page.on("pageerror", (e) =>
      console.log("page error", e.message.slice(0, 100)),
    );
    if (role !== "public") {
      const user = await db.user.findFirstOrThrow({
        where: role === "admin" ? { role } : { username: "mira-shah" },
      });
      const key = randomUUID(),
        hash = createHash("sha256").update(key).digest("hex");
      await db.token.create({
        data: {
          hash,
          uid: user.id,
          kind: "session",
          expires: new Date(Date.now() + 600000),
        },
      });
      tokens.push(hash);
      await page.context().addCookies([{ name: "ink", value: key, url: base }]);
    }
  }
  const paths = [
    ...routePaths,
    "/search?q=zzzzzz",
    "/category/insurance",
    "/category/investing",
    "/writer/posts?status=draft",
    "/admin/posts?status=pending",
    "/admin/posts#review",
    "/admin/categories#new",
    "/admin/pages#edit",
    "/#menu",
    "/writer/editor#image",
  ];
  for (const [i, route] of paths.entries()) {
    const url = route
      .replace(
        "/blog/:slug",
        "/blog/how-rural-cooperatives-are-rebuilding-local-food-supply",
      )
      .replace("/category/:slug", "/category/finance")
      .replace(":username", "mira-shah")
      .replace("*", "/missing")
      .replace(/^\/notice$/, "/notice?q=Message+received")
      .replace(/^\/search$/, "/search?q=index");
    const p =
      pages[
        url.startsWith("/writer")
          ? "writer"
          : url.startsWith("/admin")
            ? "admin"
            : "public"
      ];
    const response = await p.goto(url, { waitUntil: "domcontentloaded" });
    await p.locator("h1").first().waitFor({ state: "attached" });
    if (url.includes("/editor")) await p.locator(".tiptap").waitFor();
    if(url.endsWith("#review"))await p.getByRole("button",{name:"Review",exact:true}).first().click()
    if(url.endsWith("#new"))await p.getByText("Add category",{exact:true}).click()
    if(url.endsWith("#edit")){await p.locator("summary.btn").first().click();await p.locator("details[open] .tiptap").waitFor()}
    if(url.endsWith("#image"))await p.getByRole("button",{name:"Upload image",exact:true}).click()
    await p.evaluate(()=>Promise.all([...document.images].map(img=>{img.loading="eager";return Promise.race([img.decode().catch(()=>{}),new Promise(r=>setTimeout(r,1500))])})))
    await p.evaluate(() => document.fonts.ready);
    if (url === "/") await p.waitForTimeout(1200);
    for (const width of [1440, 768, 390]) {
      await p.setViewportSize({ width, height: width === 390 ? 844 : 960 });
      if(url.endsWith("#menu")){
        if(width===1440)await p.locator(".top nav summary").click()
        else {await p.locator(".mobile").evaluate(x=>x.open=true);await p.locator(".mobile details").evaluate(x=>x.open=true)}
      }
      const report = await p.evaluate(() => ({
        overflow: document.documentElement.scrollWidth - innerWidth,
        h1: document.querySelectorAll("h1").length,
        clipped: [
          ...document.querySelectorAll("a,button,td,th,h1,h2,h3,label,small"),
        ]
          .filter((x) => !x.classList.contains("sr-only") && x.clientWidth > 0 && x.scrollWidth > x.clientWidth + 3)
          .map((x) => x.tagName + "." + x.className),
        height: document.documentElement.scrollHeight,
      }));
      results.push({ i, url, width, status: response.status(), ...report });
      if (
        report.overflow ||
        report.h1 !== 1 ||
        report.clipped.length ||
        response.status() !== (route === "*" ? 404 : 200)
      )
        console.log(
          i,
          width,
          report.overflow,
          report.h1,
          report.clipped.slice(0, 3),
          response.status(),
        );
      await p.screenshot({
        path: dir + "/" + width + "-" + i + ".jpg",
        quality: 78,
        fullPage: true,
        caret: "initial",
      });
    }
  }
  writeFileSync(dir + "/results.json", JSON.stringify(results, null, 2));
  for (const width of [1440, 768, 390]) {
    const w = width === 1440 ? 322 : width === 768 ? 230 : 150,
      h = width === 390 ? 298 : 220;
    for (let offset = 0; offset < paths.length; offset += 12) {
      const images = [];
      for (let j = 0; j < 12 && j + offset < paths.length; j++) {
        const pic = sharp(dir + "/" + width + "-" + (offset + j) + ".jpg");
        const info = await pic.metadata();
        const input = await pic.resize({ width: w }).png().toBuffer();
        const crop = await sharp(input)
          .extract({
            left: 0,
            top: 0,
            width: w,
            height: Math.min(h, Math.round((info.height * w) / info.width)),
          })
          .png()
          .toBuffer();
        images.push({
          input: crop,
          left: (j % 4) * (w + 6),
          top: Math.floor(j / 4) * (h + 6),
        });
      }
      await sharp({
        create: {
          width: (w + 6) * 4,
          height: (h + 6) * 3,
          channels: 3,
          background: "#aabbcc",
        },
      })
        .composite(images)
        .jpeg({ quality: 90 })
        .toFile(dir + "/sheet" + width + "-" + offset + ".jpg");
    }
  }
  console.log(results.length, "screens checked");
} finally {
  await browser?.close();
  server.kill();
  await db.token.deleteMany({ where: { hash: { in: tokens } } });
  await db.$disconnect();
}
