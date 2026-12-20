import { db, current } from "../lib";
import { StaticRouter } from "react-router-dom";
import { Shell } from "./shell";
function scripts(s: string) {
  return Array.from(
    s.matchAll(/<script([^>]*)>([\s\S]*?)<\/script>/gi),
    ([, attrs, body], i) => {
      const src = attrs.match(/src=["'](https:\/\/[^"']+)["']/)?.[1];
      return src ? (
        <script key={i} async src={src} crossOrigin="anonymous" />
      ) : (
        <script key={i} dangerouslySetInnerHTML={{ __html: body }} />
      );
    },
  );
}

export async function chromeData() {
  const [cats, pages, user] = await Promise.all([
    db.category.findMany({
      where: { parentId: null },
      select: { id: true, name: true, slug: true },
    }),
    db.page.findMany({ select: { id: true, title: true, slug: true } }),
    current(),
  ]);
  return {
    cats,
    pages,
    role: user?.role ?? null,
    date: new Intl.DateTimeFormat("en-IN", {
      weekday: "long",
      day: "numeric",
      month: "long",
      year: "numeric",
      timeZone: "Asia/Kolkata",
    }).format(new Date()),
  };
}
export default async function Layout({ html, meta, chrome, location }: any) {
  const u = chrome.role;
  const s = u ? null : await db.settings.findFirst();
  const initial = JSON.stringify({ chrome, meta }).replaceAll("<", "\\u003c");
  return (
    <html lang="en">
      <head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width,initial-scale=1" />
        <title>{meta.title}</title>
        <meta name="description" content={meta.description} />
        {!meta.robots.index && <meta name="robots" content="noindex" />}
        <link rel="canonical" href={meta.alternates.canonical} />
        {Object.entries(meta.openGraph).map(([k, v]) =>
          k === "images" ? null : (
            <meta key={k} property={"og:" + k} content={String(v)} />
          ),
        )}
        {meta.openGraph.images.map((src: string) => (
          <meta key={src} property="og:image" content={src} />
        ))}
        {Object.entries(meta.twitter).map(([k, v]) =>
          k === "images" ? null : (
            <meta key={k} name={"twitter:" + k} content={String(v)} />
          ),
        )}
        {meta.twitter.images.map((src: string) => (
          <meta key={src} name="twitter:image" content={src} />
        ))}
        <link rel="icon" href="/icon.svg" />
        <link rel="stylesheet" href="/assets/site.css" />
        <script type="module" src="/assets/site.js"></script>
        {!u && scripts(s?.head || "")}
      </head>
      <body>
        <div id="app">
          <StaticRouter location={location}>
            <Shell data={chrome}>
              <main
                className="wrap"
                dangerouslySetInnerHTML={{ __html: html }}
              />
            </Shell>
          </StaticRouter>
        </div>
        <script
          type="application/json"
          id="route-data"
          dangerouslySetInnerHTML={{ __html: initial }}
        />
        {!u && scripts(s?.footer || "")}
      </body>
    </html>
  );
}
