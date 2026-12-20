import {
  createElement,
  useEffect,
  useLayoutEffect,
  useRef,
  type ComponentType,
} from "react";
import { createRoot, hydrateRoot, type Root } from "react-dom/client";
import {
  createBrowserRouter,
  matchRoutes,
  redirect,
  RouterProvider,
  useLoaderData,
  useLocation,
  useNavigate,
  ScrollRestoration,
  type LoaderFunctionArgs,
} from "react-router-dom";
import { routes } from "./routes";
import { Shell, type ChromeData } from "./shell";
import "./style.css";
import "./fonts.css";
import "./edition.css";

type Payload = {
  html: string;
  chrome: ChromeData;
  meta: {
    title: string;
    description: string;
    robots: { index: boolean };
    alternates: { canonical: string };
    openGraph: Record<string, string | string[]>;
    twitter: Record<string, string | string[]>;
  };
};
async function loadPage({ request }: LoaderFunctionArgs) {
  const response = await fetch(request.url, {
    signal: request.signal,
    headers: { "X-Inkwell-Route": "1" },
  });
  if (!response.ok && response.status !== 404) throw response;
  const data = await response.json();
  if (data.redirect) return redirect(data.redirect);
  return data as Payload;
}
function syncMetadata(meta: Payload["meta"]) {
  document.title = meta.title;
  document.head
    .querySelector("link[rel=canonical]")
    ?.setAttribute("href", meta.alternates.canonical);
  document.head
    .querySelectorAll(
      'meta[name=description],meta[name=robots],meta[property^="og:"],meta[name^="twitter:"]',
    )
    .forEach((el) => el.remove());
  function tag(key: string, content: string) {
    const el = document.createElement("meta");
    el.setAttribute(key.startsWith("og:") ? "property" : "name", key);
    el.content = content;
    document.head.append(el);
  }
  tag("description", meta.description);
  if (!meta.robots.index) tag("robots", "noindex");
  for (const [prefix, group] of [
    ["og", meta.openGraph],
    ["twitter", meta.twitter],
  ] as const)
    for (const [name, value] of Object.entries(group)) {
      if (Array.isArray(value))
        value.forEach((url) => tag(prefix + ":image", url));
      else tag(prefix + ":" + name, value);
    }
}
function mountWidgets(main: HTMLElement) {
  const roots: Root[] = [];
  let active = true;
  const nodes = main.querySelectorAll<HTMLElement>("[data-widget]");
  if (nodes.length)
    void import("./client").then((components) => {
      if (!active) return;
      for (const node of nodes) {
        const name = node.dataset.widget as keyof typeof components;
        const root = createRoot(node);
        roots.push(root);
        root.render(
          createElement(
            components[name] as ComponentType<any>,
            JSON.parse(node.dataset.props || "{}"),
          ),
        );
      }
    });
  return () => {
    active = false;
    queueMicrotask(() => roots.forEach((r) => r.unmount()));
  };
}
function initServices(main: HTMLElement) {
  const win = window as any;
  const challenges = main.querySelectorAll<HTMLElement>(".cf-turnstile");
  if (challenges.length) {
    const render = () =>
      challenges.forEach((node) => {
        if (node.isConnected && !node.children.length)
          win.turnstile?.render(node, { sitekey: node.dataset.sitekey });
      });
    if (win.turnstile) render();
    else {
      const script = document.createElement("script");
      script.src =
        "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit";
      script.onload = render;
      document.head.append(script);
    }
  }
  for (const ad of main.querySelectorAll("ins.adsbygoogle"))
    if (!ad.hasAttribute("data-adsbygoogle-status"))
      (win.adsbygoogle ??= []).push({});
}
function RouteScreen() {
  const data = useLoaderData() as Payload;
  const { pathname, search } = useLocation();
  const navigate = useNavigate();
  const main = useRef<HTMLElement>(null);
  useLayoutEffect(() => {
    syncMetadata(data.meta);
    for (const active of document.querySelectorAll<HTMLElement>(
      ".panel nav .on, .filters .on",
    )) {
      const bar = active.parentElement!;
      if (bar.scrollWidth > bar.clientWidth)
        bar.scrollLeft =
          active.offsetLeft -
          bar.offsetLeft -
          (bar.clientWidth - active.offsetWidth) / 2;
    }
    document
      .querySelectorAll("header.top details[open]")
      .forEach((el) => el.removeAttribute("open"));
  }, [data]);
  useEffect(() => {
    const section = main.current!;
    if (data !== initial) initServices(section);
    return mountWidgets(section);
  }, [data]);
  // Preserve regular browser behavior for external links, files, new tabs and modified clicks.
  function onClick(e: React.MouseEvent<HTMLElement>) {
    const target = (e.target as Element).closest("button,a");
    if (!target) return;
    if (target.hasAttribute("data-open-dialog"))
      (target.nextElementSibling as HTMLDialogElement)?.showModal();
    if (target.hasAttribute("data-close-dialog"))
      target.closest("dialog")?.close();
    if (
      !(target instanceof HTMLAnchorElement) ||
      e.defaultPrevented ||
      e.button !== 0 ||
      e.ctrlKey ||
      e.metaKey ||
      e.shiftKey ||
      e.altKey ||
      target.target ||
      target.hasAttribute("download")
    )
      return;
    const url = new URL(target.href);
    if (
      url.origin !== location.origin ||
      matchRoutes(routes, url.pathname)?.[0].route.path === "*"
    )
      return;
    e.preventDefault();
    void navigate(url.pathname + url.search + url.hash);
  }
  useEffect(() => {
    function submit(e: SubmitEvent) {
      const form = e.target;
      if (
        !(form instanceof HTMLFormElement) ||
        form.method !== "get" ||
        form.target ||
        e.defaultPrevented
      )
        return;
      const url = new URL(form.action);
      if (url.origin !== location.origin) return;
      e.preventDefault();
      url.search = new URLSearchParams(new FormData(form) as any).toString();
      void navigate(url.pathname + url.search);
    }
    document.addEventListener("submit", submit);
    return () => document.removeEventListener("submit", submit);
  }, [navigate]);
  return (
    <>
      <Shell data={data.chrome}>
        <main
          ref={main}
          key={pathname + search}
          className="wrap"
          onClick={onClick}
          dangerouslySetInnerHTML={{ __html: data.html }}
        />
      </Shell>
      <ScrollRestoration />
    </>
  );
}
function RouteError() {
  return (
    <main className="wrap">
      <h1>Unable to load this page</h1>
      <a className="btn" href={location.href}>
        Retry
      </a>{" "}
      <a href="/">Home</a>
    </main>
  );
}
const initial: Payload = {
  ...JSON.parse(document.getElementById("route-data")!.textContent!),
  html: document.querySelector("#app main")!.innerHTML,
};
const match = matchRoutes(routes, location.pathname)![0];
const router = createBrowserRouter(
  routes.map((route) => ({
    ...route,
    loader: loadPage,
    Component: RouteScreen,
    ErrorBoundary: RouteError,
  })),
  { hydrationData: { loaderData: { [match.route.id]: initial } } },
);
hydrateRoot(
  document.getElementById("app")!,
  <RouterProvider router={router} />,
);
