import { PrismaClient } from "@prisma/client";
import { cookies } from "./http";
import { createHash, randomBytes } from "crypto";
import sanitize from "sanitize-html";
const g = globalThis as any;
export const db: PrismaClient = (g.db ??= new PrismaClient());
export const env = process.env,
  base = (env.SITE_URL || env.RENDER_EXTERNAL_URL || "http://localhost:3000").replace(/\/+$/, ""),
  demo =
    env.DEMO === "true" &&
    env.NODE_ENV !== "production" &&
    !process.argv.includes("--production");
export const digest = (s: string) =>
  createHash("sha256").update(s).digest("hex");
export async function issue(uid: string, kind: string) {
  const key = randomBytes(32).toString("hex");
  await db.token.create({
    data: {
      uid,
      kind,
      hash: digest(key),
      expires: new Date(
        Date.now() + (kind === "session" ? 604800000 : 3600000),
      ),
    },
  });
  return key;
}
export async function current() {
  const hash = digest((await cookies()).get("ink")?.value || "");
  return (
    await db.token.findFirst({
      where: {
        hash,
        kind: "session",
        expires: { gt: new Date() },
        user: { status: "active" },
      },
      include: { user: true },
    })
  )?.user;
}
export {slug} from "./app/slug";
export const plain = (s: string) => sanitize(s, { allowedTags: [] });
export function clean(s: string) {
  return sanitize(s, {
    allowedTags:
      "p h2 h3 h4 strong b em i s u blockquote mark ul ol li a img table tbody thead tr th td pre code iframe hr".split(
        " ",
      ),
    allowedAttributes: {
      a: ["href", "rel", "target"],
      img: ["src", "alt", "width", "height", "title", "loading"],
      iframe: ["src", "title", "loading", "sandbox"],
    },
    allowedSchemes: ["https", "http", "mailto"],
    allowProtocolRelative: false,
    allowedIframeHostnames: ["www.youtube-nocookie.com", "www.instagram.com"],
    transformTags: {
      a: sanitize.simpleTransform("a", {
        target: "_blank",
        rel: "noopener noreferrer",
      }),
      iframe: sanitize.simpleTransform("iframe", {
        loading: "lazy",
        sandbox: "allow-scripts allow-same-origin",
        title: "Embedded media",
      }),
      img: (_, a) => ({
        tagName: "img",
        attribs: {
          ...a,
          width: String(Number(a.width) || 1200),
          height: String(Number(a.height) || 630),
          loading: "lazy",
        },
      }),
    },
    exclusiveFilter: (f) =>
      (f.tag === "img" && (!f.attribs.alt?.trim() || !f.attribs.src)) ||
      (f.tag === "p" && !f.text.trim() && !f.mediaChildren?.length),
  });
}
export function article(html: string) {
  const toc: string[] = [];
  const body = clean(html)
    .replace(
      /<h([234])>([\s\S]*?)<\/h\1>/g,
      (_, n, t) =>
        "<h" +
        n +
        ' id="section-' +
        toc.push(plain(t)) +
        '">' +
        t +
        "</h" +
        n +
        ">",
    )
    .replace(
      /<img [^>]*>/g,
      (img) =>
        "<figure>" +
        img +
        "<figcaption>" +
        (img.match(/(?:title|alt)="([^"]*)"/)?.[1] || "") +
        "</figcaption></figure>",
    );
  return { body, toc };
}
export const validAds = (s: string) =>
  /^google\.com,\s*pub-\d{16},\s*DIRECT,\s*f08c47fec0942fa0\s*$/im.test(s);
import { publicPages as pages } from "./app/routes";
export { pages };
export async function paths() {
  return [
    "",
    "search",
    ...pages,
    ...(
      await db.post.findMany({
        where: { status: "published" },
        select: { slug: true },
      })
    ).map((p) => "blog/" + p.slug),
    ...(await db.category.findMany()).map((c) => "category/" + c.slug),
    ...(
      await db.user.findMany({
        where: { posts: { some: { status: "published" } } },
        select: { username: true },
      })
    ).map((u) => "author/" + u.username),
  ];
}
