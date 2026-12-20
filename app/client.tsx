import { slug } from "./slug";
import { useState, useRef, useEffect } from "react";
import { EditorContent, useEditor } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Image from "@tiptap/extension-image";
import Highlight from "@tiptap/extension-highlight";
import { TableKit } from "@tiptap/extension-table";
import { Node } from "@tiptap/core";
async function upload(form: FormData) {
  const result = await fetch("/api/upload", { method: "POST", body: form });
  if (!result.ok) throw new Error("Upload failed");
  return result.json();
}
export function Modal({
  label,
  children,
}: {
  label: string;
  children: React.ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  return (
    <>
      <button type="button" onClick={() => ref.current?.showModal()}>
        {label}
      </button>
      <dialog ref={ref}>
        <button
          type="button"
          className="float-right"
          onClick={() => ref.current?.close()}
        >
          Close
        </button>
        {children}
      </dialog>
    </>
  );
}
export function Bookmark({ slug }: { slug: string }) {
  const key = "inkwell:" + slug;
  const [saved, set] = useState(false);
  useEffect(() => set(!!localStorage.getItem(key)), [key]);
  return (
    <button
      aria-pressed={saved}
      onClick={() => {
        if (saved) localStorage.removeItem(key);
        else localStorage.setItem(key, location.href);
        set(!saved);
      }}
    >
      {saved ? "Bookmarked" : "Bookmark"}
    </button>
  );
}
export function Copy() {
  const [s, set] = useState("Copy link");
  return (
    <button
      onClick={async () => {
        await navigator.clipboard.writeText(location.href);
        set("Copied");
      }}
    >
      {s}
    </button>
  );
}
export function Photo({ field = "", initial = "", alt = "", insert }: any) {
  const [url, set] = useState(initial),
    [text, T] = useState(alt),
    [msg, M] = useState("");
  const [file, F] = useState<File | null>(null),
    [description, D] = useState(""),
    [busy, B] = useState(false);
  const ref = useRef<HTMLDialogElement>(null),
    picker = useRef<HTMLInputElement>(null);
  const heading =
    field === "avatar"
      ? "Upload profile image"
      : field === "image"
        ? "Upload featured image"
        : "Upload image";
  async function save() {
    if (!file || !description.trim() || busy) return;
    if (file.size > 8000000) {
      M("Choose an image under 8 MB.");
      return;
    }
    const f = new FormData();
    f.set("file", file);
    f.set("alt", description.trim());
    B(true);
    try {
      const img = await upload(f);
      set(img.src);
      T(img.alt);
      insert?.(img);
      ref.current?.close();
      if (!field && !insert) location.reload();
    } catch {
      M(
        "Upload failed. Use a valid JPEG, PNG or WebP up to 8 MB and 32 megapixels.",
      );
    } finally {
      B(false);
    }
  }
  return (
    <>
      {field && (
        <>
          <input type="hidden" name={field} value={url} />
          {url && (
            <div className="row">
              <img src={url} alt={text} width="120" />
              <button
                type="button"
                onClick={() => {
                  set("");
                  T("");
                }}
              >
                Remove
              </button>
            </div>
          )}
          {field === "image" && url && (
            <label>
              Alt text
              <input
                required
                name="alt"
                value={text}
                onChange={(e) => T(e.target.value)}
              />
            </label>
          )}
        </>
      )}
      <button
        className="upload-trigger"
        type="button"
        onClick={() => {
          F(null);
          D("");
          M("");
          if (picker.current) picker.current.value = "";
          ref.current?.showModal();
        }}
      >
        <svg
          aria-hidden
          width="16"
          height="16"
          viewBox="0 0 24 24"
          fill="none"
          stroke="currentColor"
          strokeWidth="2"
          strokeLinejoin="round"
        >
          <path d="M12 16V3m-6 6 6-6 6 6M3 15v6h18v-6" />
        </svg>
        {heading}
      </button>
      <dialog
        ref={ref}
        aria-label={heading}
        onCancel={(e) => {
          if (busy) e.preventDefault();
        }}
        onKeyDown={(e) => {
          if (
            e.key === "Enter" &&
            e.target instanceof HTMLInputElement &&
            e.target.type === "text"
          ) {
            e.preventDefault();
            save();
          }
        }}
      >
        <h3>{heading}</h3>
        <small>JPEG, PNG or WebP · Up to 8 MB</small>
        <label className="mandatory">
          Choose image
          <input
            ref={picker}
            type="file"
            form="detached-upload"
            aria-required="true"
            accept="image/png,image/jpeg,image/webp"
            disabled={busy}
            onChange={(e) => {
              F(e.target.files?.[0] || null);
              M("");
            }}
          />
        </label>
        <label className="mandatory">
          Describe the image
          <input
            type="text"
            form="detached-upload"
            aria-required="true"
            placeholder="What does this image show?"
            disabled={busy}
            value={description}
            onChange={(e) => D(e.target.value)}
          />
        </label>
        {msg && <p role="alert">{msg}</p>}
        <div className="row">
          <button
            type="button"
            className="primary"
            disabled={!file || !description.trim() || busy}
            onClick={save}
          >
            {busy ? "Uploading…" : "Upload"}
          </button>
          <button
            type="button"
            disabled={busy}
            onClick={() => ref.current?.close()}
          >
            Cancel
          </button>
        </div>
      </dialog>
    </>
  );
}
const Embed = Node.create({
  name: "embed",
  group: "block",
  atom: true,
  addAttributes() {
    return { src: { default: null } };
  },
  parseHTML() {
    return [{ tag: "iframe" }];
  },
  renderHTML({ HTMLAttributes: a }) {
    return [
      "iframe",
      {
        src: /^https:\/\/(www\.youtube-nocookie\.com\/embed\/|www\.instagram\.com\/p\/)/.test(
          a.src,
        )
          ? a.src
          : "",
        sandbox: "allow-scripts allow-same-origin",
        title: "Embedded media",
      },
    ];
  },
});
const segmenter = new Intl.Segmenter(undefined, { granularity: "word" });
function wordLabel(value: string) {
  let count = 0;
  for (const part of segmenter.segment(value)) if (part.isWordLike) count++;
  return count + " " + (count === 1 ? "word" : "words");
}
export function Editor({
  post: p = {},
  cats = [],
  series = [],
  admin = false,
  cms = false,
}: any) {
  const [title, T] = useState(p.title || ""),
    [html, H] = useState(p.content || ""),
    [cat, C] = useState(p.category?.parentId || p.categoryId || ""),
    [excerpt, E] = useState(p.excerpt || ""),
    [mt, A] = useState(p.metaTitle || ""),
    [md, B] = useState(p.description || "");
  const ed = useEditor({
    immediatelyRender: false,
    extensions: [
      StarterKit.configure({
        heading: { levels: [2, 3, 4] },
        hardBreak: false,
        link: { openOnClick: false },
      }),
      Image,
      Highlight,
      TableKit,
      Embed,
    ],
    content: html,
    onUpdate: ({ editor }) => H(editor.getHTML()),
    editorProps: {
      transformPastedHTML: (s) =>
        s
          .replace(/\sstyle=(?:"[^"]*"|'[^']*')/gi, "")
          .replace(/<\/?iframe[^>]*>/gi, ""),
    },
  });
  const titleWords = wordLabel(title);
  const bodyWords = wordLabel(ed?.getText({ blockSeparator: " " }) || "");
  const seoTitle = mt.trim() || title.trim();
  const seoDescription = md.trim() || excerpt.trim();
  const run = () => ed!.chain().focus();
  const commands: Record<string, () => unknown> = {
    H2: () => run().toggleHeading({ level: 2 }).run(),
    H3: () => run().toggleHeading({ level: 3 }).run(),
    H4: () => run().toggleHeading({ level: 4 }).run(),
    B: () => run().toggleBold().run(),
    I: () => run().toggleItalic().run(),
    "• List": () => run().toggleBulletList().run(),
    "1. List": () => run().toggleOrderedList().run(),
    "Personal Thought": () => run().toggleBlockquote().run(),
    Link: () => {
      const href = prompt("HTTPS URL");
      if (href?.startsWith("https://")) run().setLink({ href }).run();
    },
    Table: () => run().insertTable({ rows: 3, cols: 2 }).run(),
    Highlight: () => run().toggleHighlight().run(),
    Embed: () => {
      const src = prompt(
        "YouTube nocookie embed URL or Instagram post embed URL",
      );
      if (src) run().insertContent({ type: "embed", attrs: { src } }).run();
    },
  };
  const levels = [
    1,
    ...Array.from(String(html).matchAll(/<h([234])>/g), (m) => +m[1]),
  ];
  const options = (a: any[]) =>
    a.map((x) => (
      <option key={x.id} value={x.id}>
        {x.name || x.title}
      </option>
    ));
  return (
    <form method="post" action="/api/action" className={cms ? "" : "split"}>
      <section>
        <input type="hidden" name="id" value={p.id || ""} />
        <input type="hidden" name="content" value={html} />
        {!cms && (
          <>
            <h1>{title || "New blog post"}</h1>
            <label>
              Title
              <input
                aria-describedby="title-count"
                name="title"
                required
                value={title}
                onChange={(e) => T(e.target.value)}
              />
            </label>
            <div className="title-info">
              <small>
                {p.slug ? "Saved URL" : "URL preview"} ·{" "}
                <span data-slug>/blog/{p.slug || slug(title) || "…"}</span>
              </small>
              <output id="title-count" className="word-count">
                {titleWords} · {title.trim().length} characters
              </output>
            </div>
            {!p.slug && (
              <small className="block">
                A number is added only if this URL is taken.
              </small>
            )}
          </>
        )}
        {!cms && (
          <>
            <small>
              <span className="star" aria-hidden="true">
                *
              </span>{" "}
              Required to submit. Drafts need a title and category.
            </small>
            <div className="body-count">
              <h4 className="mandatory">Article body</h4>
              <output className="word-count">{bodyWords}</output>
            </div>
          </>
        )}
        <div className="tools">
          {Object.entries(commands).map(([k, fn]) => (
            <button type="button" key={k} disabled={!ed} onClick={fn}>
              {k}
            </button>
          ))}
          <Photo insert={(a: any) => run().setImage(a).run()} />
        </div>
        <EditorContent className="reading" editor={ed} />
        {cms ? (
          <button name="op" value="page">
            Publish changes
          </button>
        ) : (
          <>
            <label>
              <input type="checkbox" name="original" required /> I confirm this
              content is 100% original and not copied
            </label>
            <div className="row">
              <button formNoValidate name="op" value="draft">
                Save as Draft
              </button>
              <Modal label="Preview">
                <h2>{title}</h2>
                <div
                  className="reading"
                  dangerouslySetInnerHTML={{ __html: ed?.getHTML() || "" }}
                />
              </Modal>
              {admin && p.id && (
                <button name="op" value="edit">
                  Save edits
                </button>
              )}
              <button
                className="primary"
                name="op"
                value={admin ? "publish" : "pending"}
              >
                {admin ? "Publish" : "Submit for Review"}
              </button>
            </div>
            {!admin && <small>Writers cannot publish directly.</small>}
          </>
        )}
      </section>
      {!cms && (
        <aside className="box">
          <label>
            Category
            <select
              required
              name="categoryId"
              value={cat}
              onChange={(e) => C(e.target.value)}
            >
              <option value="">Select</option>
              {options(cats.filter((c: any) => !c.parentId))}
            </select>
          </label>
          <label>
            Sub-category
            <select key={cat} name="sub" defaultValue={p.categoryId}>
              <option value="">None</option>
              {options(cats.filter((c: any) => c.parentId === cat))}
            </select>
          </label>
          <label>
            Series
            <select name="seriesId" defaultValue={p.seriesId || ""}>
              <option value="">None</option>
              {options(series)}
            </select>
          </label>
          <label>
            Tags
            <input
              name="tags"
              defaultValue={p.tags?.map((t: any) => t.name).join(", ")}
            />
          </label>
          Featured image · 1200 × 630
          <Photo field="image" initial={p.image} alt={p.alt} />
          <label>
            Caption
            <input name="caption" defaultValue={p.caption} />
          </label>
          <label>
            Excerpt
            <textarea
              required
              name="excerpt"
              value={excerpt}
              onChange={(e) => E(e.target.value)}
            />
          </label>
          <label>
            Meta title
            <input
              name="metaTitle"
              placeholder="Uses the article title by default"
              value={mt}
              onChange={(e) => A(e.target.value)}
            />
          </label>
          <label>
            Meta description
            <textarea
              name="description"
              placeholder="Uses the excerpt by default"
              value={md}
              onChange={(e) => B(e.target.value)}
            />
          </label>
          <div className="writing-counts">
            <b>Word count</b>
            <div>
              Title <strong>{titleWords}</strong>
            </div>
            <div>
              Article body <strong>{bodyWords}</strong>
            </div>
          </div>
          <h4>SEO structure checker</h4>
          {[
            [!!title.trim(), "Single H1"],
            [
              levels.every((n, i) => !i || n <= levels[i - 1] + 1),
              "Heading hierarchy",
            ],
            [
              seoTitle.length > 0 && seoTitle.length <= 60,
              "SEO title · " + seoTitle.length + "/60 characters",
            ],
            [
              seoDescription.length > 0 && seoDescription.length <= 160,
              "Description · " + seoDescription.length + "/160 characters",
            ],
            [!/<img(?![^>]*alt="[^"]+")/.test(html), "Body image alt text"],
          ].map(([ok, k]) => (
            <div key={String(k)}>
              {ok ? "✓" : "✗"} {k}
            </div>
          ))}
        </aside>
      )}
    </form>
  );
}
