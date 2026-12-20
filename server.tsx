import express from "express";
import cookieParser from "cookie-parser";
import { resolve } from "node:path";
import { renderToStaticMarkup } from "react-dom/server";
import { requestScope, Navigation } from "./http";
import { securityHeaders } from "./security";
import { db, base, paths, demo } from "./lib";
import { act, upload } from "./app/actions";
import Page, { generateMetadata } from "./app/page";
import Layout, { chromeData } from "./app/layout";
import { matchRoutes } from "react-router-dom";
import { routes } from "./app/routes";
import Missing from "./app/not-found";

const app = express();
app.disable("x-powered-by");
app.set("etag", false);
app.use((req, res, next) => {
  res.set(securityHeaders);
  requestScope.run({ req, res }, next);
});
if (demo)
  app.get(/^\/uploads\/[a-f0-9-]{36}\.webp$/, (req, res) =>
    res.sendFile(req.path.slice(9), { root: resolve(".uploads") }),
  );
app.use("/assets", express.static(resolve("dist/assets")));
app.get(["/icon.svg", "/favicon.ico"], (_, res) =>
  res.sendFile(resolve("app/icon.svg")),
);
app.use(cookieParser());
app.use((_req, res, next) => {
  res.set("Cache-Control", "private, no-store");
  next();
});
app.get("/sitemap.xml", async (_, res) => {
  const urls = (await paths()).map(
    (p) =>
      "<url><loc>" +
      new URL("/" + p, base).href.replaceAll("&", "&amp;") +
      "</loc></url>",
  );
  res
    .type("application/xml")
    .send(
      '<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">' +
        urls.join("") +
        "</urlset>",
    );
});
app.get("/robots.txt", async (_, res) =>
  res
    .type("text")
    .send(
      (await db.settings.findFirstOrThrow()).robots +
        "\nSitemap: " +
        base +
        "/sitemap.xml",
    ),
);
app.get("/ads.txt", async (_, res) =>
  res.type("text").send((await db.settings.findFirstOrThrow()).ads),
);
app.post(
  ["/api/action", "/api/upload"],
  express.raw({ type: () => true, limit: "9mb" }),
  async (req, res) => {
    if (req.get("origin") !== base)
      return res.status(403).send("Invalid origin");
    if (!req.is(["application/x-www-form-urlencoded", "multipart/form-data"]))
      return res.sendStatus(415);
    const data = await new Response(req.body, {
      headers: { "content-type": req.get("content-type")! },
    }).formData();
    if (req.path === "/api/upload") return res.json(await upload(data));
    await act(data);
    res.sendStatus(204);
  },
);
app.get(/.*/, async (req, res) => {
  res.vary("X-Inkwell-Route");
  let children, meta;
  try {
    decodeURI(req.path);
    const match = matchRoutes(routes, req.path)?.[0];
    if (!match || match.route.path === "*") throw new Navigation(404);
    const [, route, tab = ""] = match.route.path.split("/");
    const props = {
      route,
      value: match.params.slug ?? match.params.username ?? tab,
      pathname: req.path.replace(/\/+$/, "") || "/",
      query: Object.fromEntries(new URL(req.originalUrl, base).searchParams),
    };
    if (match.route.path === "/" && props.query.topic) {
      const topic = props.query.topic.trim().toLowerCase();
      if (!/^[\p{L}\p{M}\p{N}-]+$/u.test(topic)) throw new Navigation(404);
      const query = new URLSearchParams(props.query);
      query.delete("topic");
      const destination =
        "/category/" +
        encodeURIComponent(topic) +
        (query.size ? "?" + query.toString() : "");
      throw new Navigation(301, destination);
    }
    children = await Page(props);
    meta = await generateMetadata(props);
  } catch (error) {
    if (!(error instanceof Navigation && error.status === 404)) throw error;
    res.status(404);
    children = <Missing />;
    meta = {
      title: "Page not found | Inkwell",
      description: "Page not found",
      robots: { index: false },
      alternates: { canonical: base + "/" },
      openGraph: { images: [] },
      twitter: { images: [] },
    };
  }
  const payload = {
    html: renderToStaticMarkup(children),
    chrome: await chromeData(),
    meta,
  };
  if (req.get("X-Inkwell-Route") === "1") return res.json(payload);
  res
    .type("html")
    .send(
      "<!DOCTYPE html>" +
        renderToStaticMarkup(
          await Layout({ ...payload, location: req.originalUrl }),
        ),
    );
});
app.use(((err, req, res, next) => {
  if (err instanceof Navigation && err.location)
    return req.get("X-Inkwell-Route") === "1"
      ? res.json({ redirect: err.location })
      : res.redirect(err.status, err.location);
  if (err instanceof URIError || err.status === 400) return res.sendStatus(400);
  if (err.status === 413) return res.sendStatus(413);
  if (err.code === "P2002")
    return res.status(409).send("That address or slug is already registered.");
  if (err.code === "P2025") return res.sendStatus(404);
  console.error(err.name, err.code || "Request failed", demo ? err.stack : "");
  res.status(500).send("Unable to complete the request.");
}) as express.ErrorRequestHandler);
const production =
  process.argv.includes("--production") ||
  process.env.NODE_ENV === "production";
const port = Number(process.env.PORT || new URL(base).port || 3000);
app.listen(port, production ? "0.0.0.0" : "127.0.0.1", () =>
  console.log("Inkwell listening on " + base),
);
