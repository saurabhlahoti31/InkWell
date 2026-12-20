import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { createServer } from "node:net";
import { spawn } from "node:child_process";
import { once } from "node:events";
import assert from "node:assert/strict";
import { rm } from "node:fs/promises";
assert(
  process.env.DEMO === "true" &&
    process.env.DATABASE_URL.startsWith("mongodb://127.0.0.1:"),
);
let rejectMail = false;
const smtp = createServer((s) => {
  if (rejectMail) {
    s.end("554 unavailable\r\n");
    return;
  }
  let index=-1; let buf = "",
    body = false;
  s.write("220 localhost\r\n");
  s.on("data", (b) => {
    buf += b.toString();
    while (buf.includes("\r\n")) {
      const i = buf.indexOf("\r\n"),
        line = buf.slice(0, i);
      buf = buf.slice(i + 2);
      if (body && line !== ".") {
        messages[index] += line + "\n";
        continue;
      }
      if (line === "DATA") {
        body = true;
        index=messages.push("")-1;
        s.write("354 continue\r\n");
      } else if (line === "QUIT") s.end("221 bye\r\n");
      else {
        body = false;
        s.write("250 OK\r\n");
      }
    }
  });
});
const messages = [];
smtp.listen(0, "127.0.0.1");
await once(smtp, "listening");
const base = "http://127.0.0.1:34171";
const server = spawn(process.execPath, ["--import", "tsx", "server.tsx"], {
  windowsHide: true,
  env: {
    ...process.env,
    SITE_URL: base,
    PORT: "34171",
    SMTP_URL: "smtp://127.0.0.1:" + smtp.address().port,
    MAIL_FROM: "test@example.test",
    SIGNUP_NOTIFY_TO: "test@example.test",
    MEDIA_URL: "",
    S3_BUCKET: "",
  },
});
server.stderr.pipe(process.stderr);
const db = new PrismaClient(),
  email = randomUUID() + "@example.test",
  password = randomUUID();
let browser;
try {
  await Promise.race([
    once(server.stdout, "data"),
    once(server, "exit").then(() => {
      throw Error("Could not start");
    }),
  ]);
  browser = await chromium.launch({ channel: "chrome" });
  const p = await browser.newPage({ baseURL: base });
  p.setDefaultTimeout(7000);
  await p.goto("/login");
  assert.equal(await p.locator("label:has(> :required)").count(), 5);
  assert.match(
    await p
      .locator("label")
      .first()
      .evaluate((x) => getComputedStyle(x, "::before").content),
    /\*/,
  );
  await p.locator("#join [name=name]").fill("Upload test");
  await p.locator("#join [name=email]").fill(email);
  await p.locator("#join [name=password]").fill(password);
  await p.locator("button[value=signup]").click();
  await p.waitForURL("**/writer");
  for (
    let i = 0;
    (i < 60 && !messages.every((m) => m.includes("Subject:"))) ||
    (i < 60 && messages.length < 2);
    i++
  )
    await new Promise((r) => setTimeout(r, 50));
  assert.equal(messages.length, 2);
  assert(
    messages.every(
      (m) =>
        m.includes("From: Inkwell <test@example.test>") &&
        !m.includes(password) &&
        !m.includes("/verify"),
    ),
  );
  assert(
    messages.some(
      (m) =>
        m.includes("To: " + email) && m.includes("Subject: Welcome to Inkwell"),
    ),
  );
  assert(
    messages.some(
      (m) =>
        m.includes("To: test@example.test") &&
        m.includes("New writer registration") &&
        m.includes("Upload test"),
    ),
  );
  await p.locator("button.logout").click();
  await p.goto("/login");
  await p.locator("[name=email]").first().fill(email);
  await p.locator("[name=password]").first().fill(password);
  await p.locator("button[value=login]").click();
  await p.waitForURL("**/writer");
  console.log(
    "Welcome and admin notifications, immediate signup and login passed",
  );
  assert.equal(messages.length, 2);
  rejectMail = true;
  const extra = randomUUID() + "@example.test";
  try {
    const r = await fetch(base + "/api/action", {
      method: "POST",
      headers: { origin: base },
      redirect: "manual",
      body: new URLSearchParams({
        op: "signup",
        email: extra,
        password,
        name: "Delivery failure test",
      }),
    });
    assert.equal(r.headers.get("location"), "/writer");
    assert(r.headers.get("set-cookie")?.includes("ink="));
    console.log("Signup during mail rejection passed");
  } finally {
    await db.user.deleteMany({ where: { email: extra } });
  }
  await p.goto("/writer/editor");
  for (const label of ["Upload image", "Upload featured image"]) {
    await p.getByRole("button", { name: label, exact: true }).click();
    const modal = p.locator("dialog[open]");
    await modal.locator("input[type=file]").setInputFiles({
      name: "sample.png",
      mimeType: "image/png",
      buffer: await p.screenshot(),
    });
    assert(await modal.getByText("Upload", { exact: true }).isDisabled());
    await modal.locator("input[type=text]").fill("Test screenshot");
    const response = p.waitForResponse((r) => r.url().endsWith("/api/upload"));
    await modal.getByText("Upload", { exact: true }).click();
    const r = await response;
    assert.equal(r.status(), 200);
    const { src } = await r.json();
    const pic = await p.request.get(src);
    assert.equal(pic.status(), 200);
    assert.equal(pic.headers()["content-type"], "image/webp");
    await p
      .locator('img[src="' + src + '"]')
      .first()
      .waitFor();
  }
  await p.locator("button.logout").click();
  await p.waitForURL(base + "/");
  console.log("Inline and featured WebP uploads, serving and logout passed");
} finally {
  await browser?.close();
  server.kill();
  smtp.close();
  const user = await db.user.findUnique({ where: { email } });
  if (user) {
    for (const m of await db.media.findMany({ where: { uid: user.id } }))
      if (/^\/uploads\/[a-f0-9-]+\.webp$/.test(m.url))
        await rm(".uploads/" + m.url.split("/").pop(), { force: true });
    await db.media.deleteMany({ where: { uid: user.id } });
    await db.user.delete({ where: { email } });
  }
  await db.$disconnect();
}

