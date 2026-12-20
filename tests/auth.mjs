import { chromium } from "playwright-core";
import { PrismaClient } from "@prisma/client";
import { randomUUID } from "node:crypto";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new PrismaClient(),
  base = process.env.SITE_URL;
assert(
  /^http:\/\/(localhost|127\.0\.0\.1):\d+$/.test(base) &&
    process.env.DEMO === "true",
);
const email = randomUUID() + "@example.test",
  password = randomUUID(),
  browser = await chromium.launch({ channel: "chrome" }),
  p = await browser.newPage({ baseURL: base });
p.setDefaultTimeout(30000);
const submit = async (op, route) => {
  await p.locator("button[value=" + op + "]").click();
  await p.waitForURL("**/" + route + "**");
};
async function follow(kind) {
  const buf = readFileSync("dev.log"),
    s = buf.toString(buf[0] === 255 ? "utf16le" : "utf8");
  const key = s.match(new RegExp(kind + "[?]key=[a-f0-9]{64}", "g"))?.at(-1);
  assert(key, "Check dev.log");
  await p.goto("/" + key);
}
try {
  await p.goto("/login");
  await p.locator("#join [name=name]").fill("Auth test");
  await p.locator("#join [name=email]").fill(email);
  await p.locator("#join [name=password]").fill(password);
  await submit("signup", "writer");
  await p.locator("button.logout").click();
  await p.goto("/forgot");
  await p.locator("[name=email]").fill(email);
  await submit("forgot", "notice");
  await follow("reset");
  await p.locator("[name=password]").fill(password + "x");
  await submit("reset", "login");
  await p.locator("[name=email]").first().fill(email);
  await p
    .locator("[name=password]")
    .first()
    .fill(password + "x");
  await submit("login", "writer");
  await p.getByText("Welcome back, Auth test").waitFor();
  console.log("Auth passed");
} finally {
  await browser.close();
  await db.user.deleteMany({ where: { email } });
  await db.$disconnect();
}
