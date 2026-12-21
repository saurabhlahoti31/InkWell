import { db, base, article, clean, plain, pages, demo } from "../lib";
import Panel from "./panel";
import { Bookmark, Copy } from "./widgets";
import { form } from "./auth";
function Image({
  fill,
  priority,
  ...attrs
}: React.ImgHTMLAttributes<HTMLImageElement> & {
  fill?: boolean;
  priority?: boolean;
}) {
  return (
    <img
      {...attrs}
      loading={priority ? "eager" : "lazy"}
      fetchPriority={priority ? "high" : "auto"}
      style={
        fill
          ? { position: "absolute", inset: 0, width: "100%", height: "100%" }
          : undefined
      }
    />
  );
}
import { notFound } from "../http";
import { cache } from "react";
import type { Prisma } from "@prisma/client";
type Props = {
  route: string;
  value: string;
  pathname: string;
  query: Record<string, string>;
};
const include = {
  category: { include: { parent: true } },
  author: {
    select: {
      name: true,
      username: true,
      avatar: true,
      social: true,
      bio: true,
    },
  },
  series: true,
} as const;
type Post = Prisma.PostGetPayload<{ include: typeof include }>;
const getPost = cache((slug: string) =>
  db.post.findFirst({ where: { slug, status: "published" }, include }),
);
const date = (d: Date | null) =>
  d?.toLocaleDateString("en-GB", {
    day: "numeric",
    month: "short",
    year: "numeric",
  });
export async function generateMetadata({
  route: r,
  value: v,
  pathname,
  query: q,
}: Props) {
  const p = r === "blog" ? await getPost(v) : null,
    c =
      r === "category"
        ? await db.category.findUnique({ where: { slug: v } })
        : null,
    a =
      r === "author"
        ? await db.user.findUnique({ where: { username: v } })
        : null,
    b = pages.includes(r)
      ? await db.page.findUnique({ where: { slug: r } })
      : null;
  const title =
      (p?.metaTitle ||
        p?.title ||
        c?.name ||
        a?.name ||
        b?.title ||
        r ||
        "Independent stories & ideas") + " | Inkwell",
    description =
      p?.description ||
      p?.excerpt ||
      c?.description ||
      a?.bio ||
      plain(b?.content || "").slice(0, 160) ||
      "Read independent writers on technology, finance, lifestyle and travel.",
    url =
      base + pathname + (Number(q.page) > 1 ? "?page=" + Number(q.page) : ""),
    images = p?.image ? [p.image] : [];
  return {
    title,
    description,
    alternates: { canonical: url },
    openGraph: {
      title,
      description,
      url,
      images,
      type: p ? "article" : "website",
    },
    twitter: { card: "summary_large_image", title, description, images },
    robots: {
      index: ["", "blog", "author", "category", "trending", ...pages].includes(
        r,
      ),
    },
  };
}
function Card({ p, variant = "" }: { p: Post; variant?: string }) {
  return (
    <a className={"card " + variant} href={"/blog/" + p.slug}>
      {p.image && variant !== "compact" && (
        <div className="photo">
          <Image
            src={p.image}
            alt={p.alt}
            fill
            priority={variant === "lead"}
            sizes={
              variant === "side" ? "240px" : "(max-width:600px) 95vw, 50vw"
            }
          />
        </div>
      )}
      <div className="pad">
        <span className="topic">
          {p.category.parent?.name || p.category.name}
        </span>
        <h3>{p.title}</h3>
        {variant === "lead" && <p>{p.excerpt}</p>}
        <small>
          {p.author?.name ?? "Author unavailable"} · {date(p.published)} ·{" "}
          {p.reading} min read
        </small>
      </div>
    </a>
  );
}
function Author({ a }: any) {
  return (
    <div className="box row byline-box">
      {a.avatar ? (
        <img className="avatar" src={a.avatar} alt={a.name} />
      ) : (
        <span className="avatar">{a.name[0]}</span>
      )}
      <div>
        <a href={"/author/" + a.username}>
          <b>{a.name}</b> @{a.username}
        </a>
        <p>{a.bio}</p>
        {a.social.map((url: string) => (
          <a key={url} href={url} target="_blank" rel="noopener noreferrer">
            {url}{" "}
          </a>
        ))}
      </div>
    </div>
  );
}
function json(data: any) {
  return (
    <script
      type="application/ld+json"
      dangerouslySetInnerHTML={{
        __html: JSON.stringify({
          "@context": "https://schema.org",
          ...data,
        }).replace(/</g, "\\u003c"),
      }}
    />
  );
}
function crumbs(items: string[][]) {
  const list = [["Home", "/"], ...items];
  return (
    <nav className="crumb">
      {list.map(([t, url], i) => (
        <span key={i}>
          {i ? " › " : ""}
          <a href={url}>{t}</a>
        </span>
      ))}
      {json({
        "@type": "BreadcrumbList",
        itemListElement: list.map(([name, url], i) => ({
          "@type": "ListItem",
          position: i + 1,
          name,
          item: base + url,
        })),
      })}
    </nav>
  );
}
export default async function Page({ route: r, value: v, query: q }: Props) {
  if (["writer", "admin"].includes(r)) return Panel({ role: r, tab: v, q });

  if (r === "unsubscribe")
    return (
      <form className="narrow box" action="/api/action" method="post">
        <h1>Leave the weekly digest</h1>
        <input type="hidden" name="key" value={q.key || ""} />
        <p>Unsubscribe to stop receiving weekly article emails.</p>
        <button className="danger" name="op" value="unsubscribe">
          Unsubscribe
        </button>
      </form>
    );
  if (r === "login")
    return (
      <>
        <h1>Write with Inkwell</h1>
        <p className="auth-intro">
          Sign in to continue a draft or create a writer account to submit your
          first article.
        </p>
        <div className="duo auth-pair">
          {form("login")}
          {form("signup")}
        </div>
      </>
    );
  if (r === "verify" || r === "resend")
    return (
      <section className="narrow">
        <h1>Sign in to start writing</h1>
        <p>Writers no longer need email verification.</p>
        <a className="btn primary" href="/login">
          Login
        </a>
      </section>
    );
  if (r === "notice")
    return (
      <section className="narrow box">
        <h1>Inkwell</h1>
        <p role="status">{q.q}</p>
        <div className="row">
          <a className="btn primary" href="/login">
            Login
          </a>
        </div>
      </section>
    );
  if (["reset", "forgot"].includes(r))
    return (
      <section className="narrow">
        <h1>Reset password</h1>
        {form(r, q.key)}
      </section>
    );
  if (pages.includes(r)) {
    const b = await db.page.findUnique({ where: { slug: r } });
    if (!b) notFound();
    return (
      <section className="narrow static">
        <h1>{b.title}</h1>
        <small>Last updated {date(b.updated)}</small>
        <div
          className="reading"
          dangerouslySetInnerHTML={{ __html: clean(b.content) }}
        />
        {r === "contact" && form("contact")}
      </section>
    );
  }
  if (!["", "category", "author", "search", "trending", "blog"].includes(r))
    notFound();
  const s = await db.settings.findFirstOrThrow(),
    cats = await db.category.findMany({
      include: {
        parent: true,
        _count: { select: { posts: { where: { status: "published" } } } },
      },
    }),
    popular = await db.post.findMany({
      where: { status: "published" },
      include,
      orderBy: [{ views: "desc" }, { published: "desc" }],
      take: 5,
    });
  function ad(k: string) {
    const slot = (s.slots as any)[k],
      client = s.ads.match(/pub-\d{16}/)?.[0],
      active = slot?.enabled && slot.id && client;
    if (!active && !demo) return null;
    return (
      <div className={"ad " + k}>
        Advertisement
        {active && (
          <>
            <ins
              className="adsbygoogle"
              style={{ display: "block", height: "100%" }}
              data-ad-client={"ca-" + client}
              data-ad-slot={slot.id}
            />
            <script
              dangerouslySetInnerHTML={{
                __html: "(window.adsbygoogle=window.adsbygoogle||[]).push({});",
              }}
            />
          </>
        )}
      </div>
    );
  }
  const sidebar = (
    <aside>
      <div className="box">
        <h3>{r ? "Popular" : "Trending"}</h3>
        {popular.map((p, i) => (
          <a className="rank" key={p.id} href={"/blog/" + p.slug}>
            <b>0{i + 1}</b>
            {p.title}
          </a>
        ))}
      </div>
      {ad("Sidebar")}
    </aside>
  );
  const grid = (posts: Post[]) =>
    !posts.length ? (
      <section className="empty-posts">
        <h3>No articles here yet</h3>
        <p>Explore recent stories from other writers and categories.</p>
        <a href="/" className="btn">
          Browse latest articles
        </a>
      </section>
    ) : (
      <div className="gridposts">
        {posts.map((p) => (
          <Card p={p} key={p.id} />
        ))}
      </div>
    );
  const trail = (c: any) =>
    [c.parent, c].filter(Boolean).map((x) => [x.name, "/category/" + x.slug]);
  if (r === "blog") {
    const p = await getPost(v);
    if (!p) notFound();
    await db.$runCommandRaw({
      update: "Post",
      updates: [
        { q: { _id: p.id, status: "published" }, u: { $inc: { views: 1 } } },
      ],
    });
    const { body, toc } = article(p.content),
      a = p.author,
      url = "/blog/" + p.slug,
      encoded = encodeURIComponent(base + url),
      person = a
        ? {
            "@type": "Person",
            name: a.name,
            url: base + "/author/" + a.username,
            sameAs: a.social,
          }
        : undefined;
    const related = await db.post.findMany({
      where: {
        status: "published",
        id: { not: p.id },
        categoryId: {
          in: cats
            .filter(
              (c) =>
                (c.parentId || c.id) === (p.category.parentId || p.categoryId),
            )
            .map((c) => c.id),
        },
      },
      include,
      take: 3,
    });
    if (related.length < 3)
      related.push(
        ...(await db.post.findMany({
          where: {
            status: "published",
            id: { notIn: [p.id, ...related.map((x) => x.id)] },
          },
          include,
          take: 3 - related.length,
        })),
      );
    return (
      <>
        {crumbs([...trail(p.category), [p.title, url]])}
        {person && json(person)}
        {json({
          "@type": "Article",
          headline: p.title,
          author: person,
          datePublished: p.published,
          dateModified: p.updated,
          image: p.image || undefined,
          description: p.excerpt,
          mainEntityOfPage: base + url,
        })}
        <div className="split detail">
          <article>
            <header>
              <h1>{p.title}</h1>
              <p>{p.excerpt}</p>
              <small>
                {a ? (
                  <a href={"/author/" + a.username}>{a.name}</a>
                ) : (
                  "Author unavailable"
                )}{" "}
                ·{" "}
                <time dateTime={p.published?.toISOString()}>
                  {date(p.published)}
                </time>{" "}
                · Updated{" "}
                <time dateTime={p.updated.toISOString()}>
                  {date(p.updated)}
                </time>{" "}
                · {p.reading} min read
              </small>
            </header>
            {p.image && (
              <figure>
                <Image
                  width={1200}
                  height={630}
                  src={p.image}
                  alt={p.alt}
                  priority
                />
                <figcaption>{p.caption}</figcaption>
              </figure>
            )}
            {p.series && (
              <nav className="row">
                {p.series.title}
                {(
                  await db.post.findMany({
                    where: { seriesId: p.seriesId, status: "published" },
                    orderBy: { published: "asc" },
                  })
                ).map((x, i) => (
                  <a
                    className={"pill " + (x.id === p.id ? "on" : "")}
                    key={x.id}
                    href={"/blog/" + x.slug}
                  >
                    Part {i + 1}
                  </a>
                ))}
              </nav>
            )}
            {!!toc.length && (
              <nav className="box">
                <h2>Table of contents</h2>
                {toc.map((t, i) => (
                  <a className="block" key={i} href={"#section-" + (i + 1)}>
                    {t}
                  </a>
                ))}
              </nav>
            )}
            <section
              className="reading"
              dangerouslySetInnerHTML={{ __html: body }}
            />
            {ad("Content")}
            {a && <Author a={a} />}
            <div className="row">
              <Copy />
              {process.env.BOOKMARKS === "true" && <Bookmark slug={p.slug} />}
              <a href={"https://x.com/intent/post?url=" + encoded}>X</a>
              <a href={"https://wa.me/?text=" + encoded}>WhatsApp</a>
            </div>
          </article>
          {sidebar}
        </div>
        <h2>Related posts</h2>
        {grid(related)}
        {ad("Footer")}
      </>
    );
  }
  const cat = r === "category" ? cats.find((c) => c.slug === v) : undefined,
    author =
      r === "author"
        ? await db.user.findUnique({ where: { username: v } })
        : null;
  if ((r === "category" && !cat) || (r === "author" && !author)) notFound();
  const term = String(q.q || "").trim(),
    contains = { contains: term, mode: "insensitive" as const };
  const where: Prisma.PostWhereInput = {
    status: "published",
    authorId: author?.id,
    categoryId: cat
      ? {
          in: [
            cat.id,
            ...cats.filter((c) => c.parentId === cat.id).map((c) => c.id),
          ],
        }
      : undefined,
  };
  if (
    r === "search" &&
    q.filter === "Date" &&
    /^\d{4}(-\d{2}(-\d{2})?)?$/.test(term) &&
    Number.isFinite(Date.parse(term))
  ) {
    const start = new Date(term),
      end = new Date(term);
    if (term.length === 4) end.setUTCFullYear(end.getUTCFullYear() + 1);
    else if (term.length === 7) end.setUTCMonth(end.getUTCMonth() + 1);
    else end.setUTCDate(end.getUTCDate() + 1);
    where.published = { gte: start, lt: end };
  } else if (r === "search" && term) {
    if (q.filter === "Author") where.author = { name: contains };
    else if (q.filter === "Category") where.category = { name: contains };
    else {
      // Match titles like "Test 11", "Test11" and "Test-11" interchangeably.
      const boundary = /(?<=[\p{L}\p{M}])[\s-]*(?=\p{N})|(?<=\p{N})[\s-]*(?=\p{L})/gu;
      const titles = new Set([term, ...["", " ", "-"].map(
        (separator) => term.replace(boundary, separator),
      )]);
      where.OR = [
        ...Array.from(titles, (value) => ({
          title: { ...contains, contains: value },
        })),
        { excerpt: contains },
        { content: contains },
        { category: { name: contains } },
        { author: { name: contains } },
      ];
    }
  }
  const page = Math.min(100000, Math.max(1, parseInt(q.page) || 1)),
    total = await db.post.count({ where }),
    n = Math.ceil(total / 9);
  const posts = await db.post.findMany({
    where,
    include,
    orderBy: r === "trending" ? { views: "desc" } : { published: "desc" },
    skip: (page - 1) * 9,
    take: 9,
  });
  const link = (params: any) =>
    "?" + new URLSearchParams({ ...q, page: "1", ...params });
  const pager = n > 1 && (
    <nav className="row">
      {[
        page > 1 ? "Prev" : "",
        ...Array.from({ length: n }, (_, i) => i + 1).filter(
          (i) => Math.abs(i - page) < 3,
        ),
        page < n ? "Next" : "",
      ]
        .filter(Boolean)
        .map((i) => (
          <a
            key={i}
            className={"pill " + (i === page ? "on" : "")}
            href={link({
              page: i === "Next" ? page + 1 : i === "Prev" ? page - 1 : i,
            })}
          >
            {i}
          </a>
        ))}
    </nav>
  );
  if (r === "search")
    return (
      <section className="narrow">
        <h1>Search articles</h1>
        <form className="search-bar">
          <input type="hidden" name="filter" value={q.filter || "All"} />
          <input
            aria-label="Search"
            name="q"
            placeholder="Search articles…"
            defaultValue={term}
          />
          <button className="primary">Search</button>
        </form>
        <nav className="row">
          {["All", "Category", "Date", "Author"].map((k) => (
            <a
              className={"pill " + ((q.filter || "All") === k ? "on" : "")}
              href={link({ filter: k })}
              key={k}
            >
              {k}
            </a>
          ))}
        </nav>
        {q.filter === "Date" && (
          <small>Search by YYYY, YYYY-MM or YYYY-MM-DD.</small>
        )}
        <h2>
          {total || "No"} {total === 1 ? "result" : "results"}
          {term ? " for “" + term + "”" : ""}
        </h2>
        {!total && (
          <div className="box">
            <p>Try fewer words or browse a category.</p>
            <div className="row">
              {cats
                .filter((c) => !c.parentId)
                .map((c) => (
                  <a className="pill" key={c.id} href={"/category/" + c.slug}>
                    {c.name}
                  </a>
                ))}
            </div>
          </div>
        )}
        {posts.map((p) => (
          <Card key={p.id} p={p} variant="side" />
        ))}
        {pager}
      </section>
    );
  if (author)
    return (
      <>
        <h1>{author.name}</h1>
        <Author a={author} />
        <div className="activity-title">
          <h2>Articles by {author.name}</h2>
          <small>
            {total} published {total === 1 ? "post" : "posts"}
          </small>
        </div>
        {grid(posts)}
        {pager}
      </>
    );
  const categoryLinks = (
    <nav className="row filters" aria-label="Categories">
      <a className={"pill " + (!cat ? "on" : "")} href="/">
        All
      </a>
      {cats
        .filter((c) => !c.parentId)
        .map((c) => (
          <a
            className={
              "pill " + ((cat?.parentId ?? cat?.id) === c.id ? "on" : "")
            }
            key={c.id}
            href={"/category/" + c.slug}
          >
            {c.name}
          </a>
        ))}
    </nav>
  );
  if (r)
    return (
      <>
        {cat && crumbs(trail(cat))}
        <h1>{cat?.name || "Trending"}</h1>
        <p>{cat?.description}</p>
        {cat && categoryLinks}
        <nav className="row">
          {cats
            .filter((c) => c.parentId === cat?.id)
            .map((c) => (
              <a className="pill" key={c.id} href={"/category/" + c.slug}>
                {c.name}
              </a>
            ))}
        </nav>
        <div className="split">
          <section>
            {grid(posts)}
            {pager}
          </section>
          {ad("Sidebar")}
        </div>
      </>
    );
  const top = await db.post.findMany({
      where: { status: "published" },
      orderBy: [{ featured: "desc" }, { published: "desc" }],
      take: 7,
      include,
    }),
    thought = await db.post.findFirst({
      where: { status: "published", category: { slug: "opinion" } },
      include,
    });
  return (
    <>
      <h1 className="sr-only">Inkwell independent writing</h1>
      <nav aria-label="Explore topics" className="topicLine">
        <b>
          <svg
            width="18"
            height="18"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            aria-hidden="true"
          >
            <path d="m2 18 8-8 4 4 8-10m-7 0h7v7" />
          </svg>
          In focus
        </b>
        {cats
          .filter((c) => c.parentId && c._count.posts > 0)
          .map((c) => (
            <a key={c.id} href={"/category/" + c.slug}>
              {c.name}
            </a>
          ))}
      </nav>
      {!!top.length && (
        <section className={top.length > 4 ? "hero paper" : "hero"}>
          <h2 className="sr-only">Featured articles</h2>
          <Card p={top[0]} variant="lead" />
          <div>
            {top.slice(1, 4).map((p) => (
              <Card key={p.id} p={p} variant="side" />
            ))}
          </div>
          {top.length > 4 && (
            <aside className="more">
              <h2>More to read</h2>
              {top.slice(4).map((p, i) => (
                <Card key={p.id} p={p} variant={i ? "compact" : "cover"} />
              ))}
            </aside>
          )}
        </section>
      )}
      {categoryLinks}
      {ad("Header")}
      <div className="split">
        <section>
          <h2>Latest articles</h2>
          {grid(posts)}
          {pager}
        </section>
        {sidebar}
      </div>
      {thought && (
        <>
          <h2>Personal thoughts & opinions</h2>
          <blockquote>
            <a href={"/blog/" + thought.slug}>
              {thought.excerpt}
              {thought.author && " — " + thought.author.name}
            </a>
          </blockquote>
        </>
      )}
      <div className="duo">
        <section className="box invite">
          <h2>Write with us</h2>
          <p>
            Share a lesson from your work, your neighbourhood or your travels.
          </p>
          <a className="btn primary" href="/login#join">
            Become a contributor
          </a>
        </section>
        <section>
          <h2>Weekly digest</h2>
          {form("subscribe")}
        </section>
      </div>
      {ad("Footer")}
    </>
  );
}
