import { Icon, WriterStats, NoPosts } from "./writer";
import { demo, current, db, base, paths, validAds, article } from "../lib";
import { notFound, redirect } from "../http";

import { Editor, Modal, Photo } from "./widgets";
const badges: any = {
  draft: "Draft",
  pending: "Pending Review",
  published: "Published",
  rejected: "Rejected",
  active: "Active",
  blocked: "Blocked",
};
function badge(s: string) {
  return <span className={"badge " + s}>{badges[s]}</span>;
}
function action(op: string, label: string, id: string, value = "") {
  return (
    <form method="post" action="/api/action">
      <input type="hidden" name="id" value={id} />
      <input type="hidden" name="value" value={value} />
      <button
        className={["delete", "remove", "block"].includes(op) ? "danger" : ""}
        name="op"
        value={op}
      >
        {label}
      </button>
    </form>
  );
}
function table(head: string, rows: any[][]) {
  if (!rows.length)
    return (
      <section className="empty-posts">
        <h3>No entries yet</h3>
        <p>New entries will appear here.</p>
      </section>
    );
  return (
    <div className="scroll">
      <table>
        <thead>
          <tr>
            {head.split("|").map((h) => (
              <th key={h}>{h}</th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((r, i) => (
            <tr key={i}>
              {r.map((x, j) => (
                <td key={j} data-label={head.split("|")[j]}>
                  {x}
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}
export default async function Panel({ role, tab = "", q }: any) {
  const u = await current();
  if (!u) redirect("/login");
  if (role !== u.role) redirect("/" + u.role);
  const admin = role === "admin",
    home = "/" + role;
  const nav = admin
    ? {
        "": "Overview",
        posts: "Posts",
        writers: "Writers",
        categories: "Categories",
        pages: "Static pages",
        settings: "SEO & AdSense",
        media: "Media",
        messages: "Messages",
      }
    : { "": "Dashboard", posts: "My posts", profile: "Profile settings" };
  const heading = (nav as any)[tab];
  if (!Object.hasOwn(nav, tab) && tab !== "editor") notFound();
  const cats = await db.category.findMany({ include: { parent: true } }),
    series = await db.series.findMany(),
    s = await db.settings.findFirstOrThrow(),
    slots = s.slots as any;
  const scope = admin ? {} : { authorId: u.id };
  let body;
  if (tab === "editor") {
    const post = q.id
      ? await db.post.findFirst({
          where: { ...scope, id: q.id },
          include: { tags: true, category: true },
        })
      : undefined;
    if (
      q.id &&
      (!post || (!admin && !["draft", "rejected"].includes(post.status)))
    )
      notFound();
    body = <Editor post={post} cats={cats} series={series} admin={admin} />;
  } else if (!tab || tab === "posts") {
    const statuses = ["pending", "published", "rejected", "draft"];
    const posts = await db.post.findMany({
      where: {
        ...scope,
        ...(tab && statuses.includes(q.status) ? { status: q.status } : {}),
      },
      include: {
        category: { include: { parent: true } },
        author: { select: { name: true } },
      },
      orderBy: { updated: "desc" },
    });
    const count = (st: string) => posts.filter((p) => p.status === st).length;
    const metrics = admin
      ? {
          "Total blogs": posts.length,
          "Pending reviews": count("pending"),
          "Active writers": await db.user.count({
            where: { role: "writer", status: "active" },
          }),
          "Unread messages": await db.message.count({ where: { read: false } }),
        }
      : {
          "Total posts": posts.length,
          Drafts: count("draft"),
          "Pending review": count("pending"),
          Published: count("published"),
          Rejected: count("rejected"),
        };
    body = (
      <>
        {!tab ? (
          <>
            {admin ? (
              <div className="metrics">
                {Object.entries(metrics).map(([k, n]) => (
                  <div className="box" key={k}>
                    <small>{k}</small>
                    <h2>{n}</h2>
                  </div>
                ))}
              </div>
            ) : (
              <WriterStats posts={posts} />
            )}
            <div className="activity-title">
              <h2>Recent {admin ? "submissions" : "activity"}</h2>
              {!admin && posts.length > 0 && (
                <a href="/writer/posts">View all posts →</a>
              )}
            </div>
          </>
        ) : (
          <div className="row">
            {["", ...statuses].map((k) => (
              <a
                className={"pill " + ((q.status || "") === k ? "on" : "")}
                key={k}
                href={"?status=" + k}
              >
                {badges[k] || "All"}
              </a>
            ))}
          </div>
        )}
        {!admin && !posts.length ? (
          <NoPosts filtered={!!tab && statuses.includes(q.status)} />
        ) : (
          table(
            admin
              ? "Post|Writer|Category|Updated|Status|Actions"
              : tab
                ? "Post|Category|Updated|Status|Actions"
                : "Post|Status|Updated",
            (tab ? posts : posts.slice(0, 6)).map((p) => {
              const edit = (
                  <a className="btn" href={home + "/editor?id=" + p.id}>
                    Edit
                  </a>
                ),
                del = action("delete", "Delete", p.id);
              if (!admin && !tab)
                return [
                  <a
                    className="activity-link"
                    href={
                      p.status === "published"
                        ? "/blog/" + p.slug
                        : p.status === "pending"
                          ? "/writer/posts?status=pending"
                          : home + "/editor?id=" + p.id
                    }
                  >
                    {p.title}
                  </a>,
                  badge(p.status),
                  p.updated.toLocaleDateString("en-GB", {
                    day: "numeric",
                    month: "short",
                    year: "numeric",
                  }),
                ];
              return [
                <>
                  {p.image && <img width="72" src={p.image} alt={p.alt} />}
                  {p.title}
                </>,
                ...(admin ? [p.author?.name ?? "Author unavailable"] : []),
                [p.category.parent?.name, p.category.name]
                  .filter(Boolean)
                  .join(" › "),
                p.updated.toLocaleDateString(),
                badge(p.status),
                <div className="row">
                  {admin ? (
                    <Modal label="Review">
                      <h2>{p.title}</h2>
                      {p.excerpt}
                      {p.image && <img src={p.image} alt={p.alt} />}
                      <div
                        className="reading"
                        dangerouslySetInnerHTML={{
                          __html: article(p.content).body,
                        }}
                      />
                      {edit}
                      {p.status === "pending" && (
                        <>
                          {action("approve", "Approve & Publish", p.id)}
                          <form method="post" action="/api/action">
                            <input type="hidden" name="id" value={p.id} />
                            <label>
                              Feedback
                              <textarea required name="note" />
                            </label>
                            <button name="op" value="reject">
                              Reject
                            </button>
                          </form>
                        </>
                      )}
                      {action(
                        "feature",
                        p.featured ? "Unfeature" : "Feature on Home",
                        p.id,
                        p.featured ? "no" : "yes",
                      )}
                      {del}
                    </Modal>
                  ) : (
                    <>
                      {p.status === "rejected" && (
                        <Modal label="View feedback">
                          <p>{p.note}</p>
                        </Modal>
                      )}
                      {["draft", "rejected"].includes(p.status) ? (
                        <>
                          {edit}
                          {del}
                        </>
                      ) : p.status === "published" ? (
                        <a href={"/blog/" + p.slug}>View</a>
                      ) : (
                        "Awaiting review"
                      )}
                    </>
                  )}
                </div>,
              ];
            }),
          )
        )}
        {admin && !tab && (
          <div className="box">
            <h3>AdSense status</h3>ads.txt{" "}
            {validAds(s.ads) ? "Valid" : "needs review"} · Sitemap{" "}
            {s.submitted ? "submitted" : "unconfirmed"}
            <p>
              Disabled slots:{" "}
              {["Header", "Sidebar", "Content", "Footer"]
                .filter((k) => !slots[k]?.enabled)
                .join(", ") || "none"}
            </p>
          </div>
        )}
      </>
    );
  } else if (tab === "profile")
    body = (
      <form className="box" method="post" action="/api/action">
        <h3>Public profile</h3>
        <Photo field="avatar" initial={u.avatar} />
        <label>
          Display name
          <input required name="name" defaultValue={u.name} />
        </label>
        <label>
          Bio
          <textarea name="bio" defaultValue={u.bio} />
        </label>
        <label>
          Social links, one per line
          <textarea
            name="social"
            defaultValue={(u.social as string[]).join("\n")}
          />
        </label>
        <h3>Change password</h3>
        <small>Leave both fields blank to keep your current password.</small>
        <label>
          Current password
          <input type="password" name="old" />
        </label>
        <label>
          New password
          <input type="password" name="password" />
        </label>
        <button className="primary" name="op" value="profile">
          Save changes
        </button>
      </form>
    );
  else if (tab === "writers")
    body = table(
      "Name|Role|Posts|Status|Actions",
      (
        await db.user.findMany({
          include: { _count: { select: { posts: true } } },
        })
      ).map((w) => [
        <>
          {w.name}
          <small className="block">{w.email}</small>
        </>,
        w.role,
        w._count.posts,
        badge(w.status),
        w.role === "writer" && (
          <div className="row">
            {w.status === "active"
              ? action("block", "Block", w.id)
              : action("activate", "Approve", w.id)}
            {action("remove", "Delete", w.id)}
          </div>
        ),
      ]),
    );
  else if (tab === "categories") {
    function manage(kind: string, x: any = {}) {
      return (
        <Modal
          key={x.id || kind}
          label={
            x.name ||
            x.title ||
            (
              {
                category: "Add category",
                series: "New series",
                tag: "New tag",
              } as any
            )[kind]
          }
        >
          <h3>
            {x.id ? "Edit" : "New"} {kind}
          </h3>
          <form method="post" action="/api/action">
            <input type="hidden" name="id" value={x.id || ""} />
            <label>
              Name
              <input required name="name" defaultValue={x.name || x.title} />
            </label>
            <label>
              Slug
              <input name="slug" defaultValue={x.slug} />
            </label>
            {kind === "category" && !x.id && (
              <label>
                Parent
                <select name="parent">
                  <option value="">Top level</option>
                  {cats
                    .filter((c) => !c.parentId)
                    .map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                </select>
              </label>
            )}
            {kind !== "tag" && (
              <label>
                Description
                <textarea name="description" defaultValue={x.description} />
              </label>
            )}
            <button className="primary" name="op" value={kind}>
              Save
            </button>
          </form>
        </Modal>
      );
    }
    body = (
      <>
        {manage("category")}
        {cats
          .filter((c) => !c.parentId)
          .map((c) => (
            <div className="row box" key={c.id}>
              {manage("category", c)} ›{" "}
              {cats
                .filter((a) => a.parentId === c.id)
                .map((a) => manage("category", a))}
            </div>
          ))}
        <h2>Tags</h2>
        <div className="row tag-list">
          {(await db.tag.findMany()).map((t) => manage("tag", t))}
          {manage("tag")}
        </div>
        <h2>Series</h2>
        <div className="row">
          {series.map((t) => manage("series", t))}
          {manage("series")}
        </div>
      </>
    );
  } else if (tab === "pages")
    body = table(
      "Page|URL|Updated|Edit",
      (await db.page.findMany()).map((p) => [
        p.title,
        "/" + p.slug,
        p.updated.toLocaleDateString(),
        <details>
          <summary className="btn">Edit</summary>
          <Editor cms post={p} />
        </details>,
      ]),
    );
  else if (tab === "settings") {
    const reachable = await fetch(base + "/robots.txt", {
      signal: AbortSignal.timeout(2500),
    })
      .then((r) => r.ok)
      .catch(() => false);
    body = (
      <form method="post" action="/api/action" className="box">
        <h3>Crawl files</h3>
        <a className="inline-link" href="/sitemap.xml">
          Sitemap · {(await paths()).length} URLs
        </a>{" "}
        ·{" "}
        <a className="inline-link" href="/robots.txt">
          robots.txt {reachable ? "reachable" : "check connection"}
        </a>
        <label>
          <input
            type="checkbox"
            defaultChecked={s.submitted}
            name="submitted"
          />{" "}
          Sitemap submitted
        </label>
        <h3>Site scripts and publisher files</h3>
        {(["head", "footer", "robots", "ads"] as const).map((k) => (
          <label key={k}>
            {
              {
                head: "Head scripts",
                footer: "Footer scripts",
                robots: "robots.txt",
                ads: "ads.txt",
              }[k]
            }
            <textarea name={k} defaultValue={s[k]} />
          </label>
        ))}
        {validAds(s.ads)
          ? "Valid Google publisher entry"
          : "Check publisher entry"}
        <h3>Ad placements</h3>
        <div className="slot-fields">
          {["Header", "Sidebar", "Content", "Footer"].map((k, i) => (
            <label key={k}>
              <input
                type="checkbox"
                name={k}
                defaultChecked={slots[k]?.enabled}
              />{" "}
              {k} {["728 × 90", "300 × 250", "280 minimum", "728 × 90"][i]}
              <input
                placeholder="Slot ID"
                name={k + "Id"}
                pattern="[0-9]+"
                defaultValue={slots[k]?.id}
              />
            </label>
          ))}
        </div>
        <button className="primary" name="op" value="settings">
          Save & Validate
        </button>
      </form>
    );
  } else if (tab === "media") {
    const refs = JSON.stringify(
      await Promise.all([
        db.post.findMany(),
        db.page.findMany(),
        db.user.findMany({ select: { avatar: true } }),
      ]),
    );
    const media = await db.media.findMany({
      where: { alt: { contains: q.q || "", mode: "insensitive" } },
      orderBy: { created: "desc" },
    });
    body = (
      <>
        <div className="media-toolbar">
          <form className="search-bar">
            <input
              aria-label="Search media"
              name="q"
              placeholder="Search alt text"
              defaultValue={q.q}
            />
            <button>Search</button>
          </form>
          <Photo />
        </div>
        {!media.length ? (
          <section className="empty-posts">
            <h3>
              {q.q ? "No matching images" : "Your media library is empty"}
            </h3>
            {q.q ? (
              <a className="inline-link" href="/admin/media">
                Clear search
              </a>
            ) : (
              <p>Upload a JPEG, PNG or WebP image to add it to the library.</p>
            )}
          </section>
        ) : (
          <form method="post" action="/api/action">
            <div className="gridposts media-grid">
              {media.map((m) => (
                <label className="box" key={m.id}>
                  <img src={m.url} alt={m.alt} />
                  <input
                    name="selected"
                    value={m.id}
                    type="checkbox"
                    disabled={refs.includes(m.url)}
                  />
                  <span className="badge published">WebP</span> {m.width} ×{" "}
                  {m.height} · {m.alt ? "✓ " + m.alt : "Missing alt"} ·{" "}
                  {refs.includes(m.url) ? "Used" : "Unused"}
                </label>
              ))}
            </div>
            <button className="danger" name="op" value="media">
              Delete selected
            </button>
          </form>
        )}
      </>
    );
  } else if (tab === "messages") {
    const messages = await db.message.findMany({
        orderBy: { created: "desc" },
      }),
      m = messages.find((m) => m.id === q.id);
    body = !messages.length ? (
      <section className="empty-posts">
        <h3>Your inbox is empty</h3>
        <p>Messages from the contact form will appear here.</p>
        <a href="/contact" className="btn">
          View contact form
        </a>
      </section>
    ) : (
      <div className="duo inbox">
        <div>
          {messages.map((x) => (
            <div key={x.id}>
              {action(
                "read",
                (x.read ? "" : "● ") + x.name + " · " + x.subject,
                x.id,
              )}
            </div>
          ))}
        </div>
        {m ? (
          <section className="box">
            <h3>{m.subject}</h3>
            {m.email}
            <p>{m.message}</p>
            <a
              href={"mailto:" + encodeURIComponent(m.email).replace("%40", "@")}
            >
              Reply by email
            </a>
          </section>
        ) : (
          <p className="box">Select a message to read it.</p>
        )}
      </div>
    );
  }
  return (
    <div className={admin ? "panel" : "panel writer-panel"}>
      <nav aria-label={admin ? "Admin navigation" : "Writer navigation"}>
        {Object.entries(nav).map(([k, t]) => (
          <a
            key={k}
            aria-current={tab === k ? "page" : undefined}
            className={tab === k ? "on" : ""}
            href={home + "/" + k}
          >
            {!admin && (
              <Icon
                name={
                  k === "posts"
                    ? "all"
                    : k === "profile"
                      ? "profile"
                      : "dashboard"
                }
              />
            )}
            {t}
          </a>
        ))}
        <form method="post" action="/api/action">
          <button className="logout" name="op" value="logout">
            <svg
              aria-hidden="true"
              width="18"
              height="18"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
            >
              <path d="M10 4H4v16h6M9 12h12m-5-5 5 5-5 5" />
            </svg>
            Logout
          </button>
        </form>
      </nav>
      <div className="min-w-0">
        {tab !== "editor" && (
          <div className="row justify-between panel-heading">
            <h1>{!tab && !admin ? "Welcome back, " + u.name : heading}</h1>
            {(!tab || tab === "posts") && (
              <a className="btn primary" href={home + "/editor"}>
                <Icon name="plus" />
                New blog post
              </a>
            )}
          </div>
        )}
        {body}
      </div>
    </div>
  );
}
