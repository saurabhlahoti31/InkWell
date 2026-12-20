import { mkdir, writeFile, rm } from "node:fs/promises";
import {
  db,
  base,
  env,
  demo,
  current,
  digest,
  issue,
  slug,
  clean,
  plain,
} from "../lib";
import { cookies, headers } from "../http";
import { redirect } from "../http";
import bcrypt from "bcryptjs";
import { mailTransport, notifySignup } from "./mail";
import sharp from "sharp";
import {
  S3Client,
  PutObjectCommand,
  DeleteObjectCommand,
} from "@aws-sdk/client-s3";
import { randomUUID } from "crypto";
const fail = (msg: string): never =>
  redirect("/notice?q=" + encodeURIComponent(msg));
async function guard(op: string, f: FormData) {
  const h = await headers();
  if (h.get("origin") !== base) fail("Invalid origin");
  if (
    !["login", "signup", "contact", "forgot", "subscribe", "reset"].includes(op)
  )
    return;
  const ip = env.TRUST_PROXY === "true" ? h.get("x-real-ip") : "global";
  const key = digest(op + ip + Math.floor(Date.now() / 900000));
  await db.limit.deleteMany({ where: { expires: { lt: new Date() } } });
  if (
    (
      await db.limit.upsert({
        where: { key },
        create: { key, count: 1, expires: new Date(Date.now() + 900000) },
        update: { count: { increment: 1 } },
      })
    ).count > 12
  )
    fail("Too many attempts. Try again in 15 minutes.");
  if (!demo) {
    const r = await fetch(
      "https://challenges.cloudflare.com/turnstile/v0/siteverify",
      {
        method: "POST",
        body: new URLSearchParams({
          secret: env.TURNSTILE_SECRET || "",
          response: String(f.get("cf-turnstile-response")),
        }),
      },
    );
    if (!(await r.json()).success) fail("Please complete the security check.");
  }
}
const storage = () =>
  new S3Client({
    endpoint: env.S3_ENDPOINT,
    region: env.S3_REGION || "auto",
    forcePathStyle: true,
  });
export async function upload(f: FormData) {
  await guard("upload", f);
  const u = await current(),
    file = f.get("file"),
    alt = String(f.get("alt") || "").trim();
  if (!u || !alt || !(file instanceof File) || file.size > 8000000)
    throw Error("Invalid upload");
  const pic = sharp(Buffer.from(await file.arrayBuffer()), {
    limitInputPixels: 32000000,
  });
  if (!["jpeg", "png", "webp"].includes((await pic.metadata()).format || ""))
    throw Error("Unsupported format");
  const {
    data,
    info: { width, height },
  } = await pic
    .rotate()
    .resize({ width: 1920, withoutEnlargement: true })
    .webp({ quality: 82 })
    .toBuffer({ resolveWithObject: true });
  const Key = randomUUID() + ".webp",
    local = demo && !env.S3_BUCKET && !env.MEDIA_URL,
    url = local
      ? "/uploads/" + Key
      : env.MEDIA_URL?.replace(/\/$/, "") + "/" + Key;
  if (local) {
    await mkdir(".uploads", { recursive: true });
    await writeFile(".uploads/" + Key, data, { flag: "wx" });
  } else if (!env.MEDIA_URL || !env.S3_BUCKET)
    throw Error("Media storage not configured");
  else
    await storage().send(
      new PutObjectCommand({
        Bucket: env.S3_BUCKET,
        Key,
        Body: data,
        ContentType: "image/webp",
      }),
    );
  await db.media.create({ data: { uid: u.id, url, width, height, alt } });
  return { src: url, alt, width, height };
}
export async function act(f: FormData) {
  const v = (k: string) => String(f.get(k) || "").trim(),
    op = v("op"),
    email = v("email").toLowerCase(),
    password = String(f.get("password") || ""),
    name = v("name"),
    id = v("id"),
    where = { id };
  await guard(op, f);
  const hash = async () =>
    password.length >= 10 && Buffer.byteLength(password) <= 72
      ? bcrypt.hash(password, 12)
      : fail("Use 10 or more characters, up to 72 bytes.");
  if (
    ["login", "signup", "contact", "subscribe", "forgot"].includes(op) &&
    !/^([^\s@,;<>]+)@[^\s@,;<>]+\.[^\s@,;<>]+$/.test(email)
  )
    fail("Enter a valid email.");
  if (op === "contact") {
    if (!name || !v("message")) fail("Complete the form.");
    await db.message.create({
      data: {
        name,
        email,
        message: v("message"),
        subject: v("subject") || "Contact",
      },
    });
    fail("Thanks for writing. Your message reached our editors.");
  }
  if (op === "unsubscribe" && v("key")) {
    await db.subscriber.deleteMany({ where: { key: v("key") } });
    fail("Subscription removed.");
  }
  if (op === "subscribe") {
    await db.subscriber.upsert({
      where: { email },
      create: { email },
      update: {},
    });
    fail("You’re subscribed to the weekly digest.");
  }
  if (op === "signup" || op === "login") {
    let user = await db.user.findUnique({ where: { email } });
    if (op === "signup") {
      if (!name) return fail("Enter your full name.");
      if (user)
        return fail(
          "This email is already registered. Sign in or reset your password.",
        );
      user = await db.user.create({
        data: {
          name,
          email,
          passwordHash: await hash(),
          role: "writer",
          username: slug(name) + "-" + randomUUID().slice(0, 8),
        },
      });
    } else if (
      !user ||
      user.status !== "active" ||
      !(await bcrypt.compare(password, user.passwordHash)) ||
      (user.role === "admin" && !user.verified)
    ) {
      return fail("Invalid login or inactive account.");
    }
    if (op === "signup")
      void notifySignup(user).catch(() =>
        console.warn("Signup mail unavailable."),
      );
    const jar = await cookies();
    jar.set("ink", await issue(user.id, "session"), {
      httpOnly: true,
      secure: base.startsWith("https:"),
      sameSite: "lax",
      path: "/",
      maxAge: 604800,
    });
    redirect("/" + user.role);
  }
  if (op === "forgot") {
    const transport = mailTransport();
    const configured = !!transport;
    if (!configured && !demo)
      return fail(
        "Password reset email is unavailable. Contact the site administrator.",
      );
    const user = await db.user.findUnique({ where: { email } });
    if (user && user.status === "active") {
      const key = await issue(user.id, "reset");
      const url = base + "/reset?key=" + key;
      if (!configured) console.log(url);
      else
        try {
          const result = await transport!.sendMail({
            from: env.MAIL_FROM,
            to: email,
            subject: "Reset your Inkwell password",
            text:
              "Open this link within one hour to reset your password.\n\n" +
              url +
              "\n\nIf you did not request this, ignore this message.",
          });
          if (!result.accepted.length) throw Error("Message rejected");
        } catch {
          await db.token.deleteMany({ where: { hash: digest(key) } });
          return fail(
            "Email delivery failed. Try again or contact the site administrator.",
          );
        }
    }
    return fail(
      configured
        ? "If registered, check your email for a reset link."
        : "Local demo: no reset email was sent. Check the server terminal.",
    );
  }
  if (op === "reset") {
    const token = await db.token.findFirst({
      where: {
        hash: digest(v("key")),
        kind: "reset",
        expires: { gt: new Date() },
      },
    });
    if (!token) return fail("Invalid or expired link.");
    await db.$transaction([
      db.token.delete({ where: { hash: token.hash } }),
      db.user.update({
        where: { id: token.uid },
        data: {
          passwordHash: await hash(),
          tokens: { deleteMany: { kind: { in: ["session", "reset"] } } },
        },
      }),
    ]);
    redirect("/login");
  }
  const u = await current();
  if (!u || (u.role === "admin" && !u.verified)) return redirect("/login");
  const admin = u.role === "admin",
    home = "/" + u.role;
  if (op === "logout") {
    await db.token.deleteMany({
      where: { hash: digest((await cookies()).get("ink")?.value || "") },
    });
    (await cookies()).delete("ink");
    redirect("/");
  }
  if (op === "profile") {
    if (
      password &&
      !(await bcrypt.compare(String(f.get("old") || ""), u.passwordHash))
    )
      fail("Check current password.");
    const avatar = v("avatar");
    if (
      avatar &&
      !(await db.media.count({ where: { uid: u.id, url: avatar } }))
    )
      fail("Invalid avatar");
    await db.user.update({
      where: { id: u.id },
      data: {
        name,
        avatar,
        bio: v("bio"),
        social: v("social")
          .split(/\s+/)
          .filter((x) => /^https:\/\//.test(x)),
        ...(password
          ? { passwordHash: await hash(), tokens: { deleteMany: {} } }
          : {}),
      },
    });
    redirect(home);
  }
  const editable = admin
    ? where
    : {
        id,
        authorId: u.id,
        status: { in: ["draft", "rejected"] as ("draft" | "rejected")[] },
      };
  if (op === "delete") {
    await db.post.delete({ where: editable });
    redirect(home + "/posts");
  }
  if (["draft", "pending", "publish", "edit"].includes(op)) {
    if (!admin && ["publish", "edit"].includes(op)) fail("Admin only");
    const title = v("title"),
      content = clean(v("content")),
      image = v("image"),
      alt = v("alt"),
      metaTitle = v("metaTitle"),
      description = v("description");
    if (!title || !v("categoryId") || !slug(title))
      fail("Title and category required.");
    if (
      image &&
      (!alt ||
        (!(await db.media.count({ where: { url: image } })) &&
          !(await db.post.count({ where: { id, image } }))))
    )
      fail("Check cover and alt text.");
    let level = 1;
    for (const [, n] of content.matchAll(/<h([234])>/g)) {
      if (+n > level + 1) fail("Do not skip heading levels.");
      level = +n;
    }
    if (
      op !== "draft" &&
      (!v("original") ||
        !plain(content).trim() ||
        !v("excerpt") ||
        metaTitle.length > 60 ||
        description.length > 160)
    )
      fail("Check originality, excerpt, body and metadata.");
    const tags = [
      ...new Set(
        v("tags")
          .split(",")
          .map((t) => t.trim())
          .filter((t) => slug(t)),
      ),
    ].map((name) => ({
      where: { slug: slug(name) },
      create: { slug: slug(name), name },
    }));
    if (
      v("sub") &&
      !(await db.category.count({
        where: { id: v("sub"), parentId: v("categoryId") },
      }))
    )
      fail("Check sub-category.");
    if (
      !(await db.category.count({
        where: { id: v("categoryId"), parentId: null },
      }))
    )
      fail("Choose an existing top-level category.");
    if (
      v("seriesId") &&
      !(await db.series.count({ where: { id: v("seriesId") } }))
    )
      fail("Choose an existing series.");
    const data = {
      title,
      content,
      image,
      alt,
      caption: v("caption"),
      metaTitle,
      description,
      excerpt: v("excerpt"),
      seriesId: v("seriesId") || null,
      categoryId: v("sub") || v("categoryId"),
      reading: Math.max(1, Math.ceil(plain(content).split(/\s+/).length / 220)),
      status:
        op === "publish"
          ? ("published" as const)
          : op === "edit"
            ? undefined
            : (op as "draft" | "pending"),
      ...(op === "publish" ? { published: new Date() } : {}),
    };
    if (id)
      await db.post.update({
        where: editable,
        data: { ...data, tags: { set: [], connectOrCreate: tags } },
      });
    else {
      const root = slug(title);
      let candidate = root;
      // The unique index arbitrates simultaneous saves of the same title.
      for (let attempt = 0; ; attempt++) {
        try {
          await db.post.create({
            data: {
              ...data,
              slug: candidate,
              authorId: u.id,
              tags: { connectOrCreate: tags },
            },
          });
          break;
        } catch (error) {
          if ((error as { code?: string }).code !== "P2002" || attempt >= 8)
            throw error;
          const existing = await db.post.findMany({
            where: {
              OR: [{ slug: root }, { slug: { startsWith: root + "-" } }],
            },
            select: { slug: true },
          });
          const used = new Set(existing.map((p) => p.slug));
          if (!used.has(candidate)) throw error;
          let n = 2;
          while (used.has(root + "-" + n)) n++;
          candidate = root + "-" + n;
        }
      }
    }
    redirect(home + "/posts");
  }
  if (!admin) return fail("Admin only");
  let path = "posts";
  if (op === "approve" || op === "reject") {
    if (op === "reject" && !v("note")) fail("Feedback required");
    await db.post.update({
      where: { id, status: "pending" },
      data:
        op === "approve"
          ? { status: "published", published: new Date(), note: "" }
          : { status: "rejected", note: v("note") },
    });
  }
  if (op === "feature")
    await db.post.update({ where, data: { featured: v("value") === "yes" } });
  if (["block", "activate", "remove"].includes(op)) {
    path = "writers";
    const w = { id, role: "writer" as const };
    if (op === "remove") {
      if (
        (await db.post.count({ where: { authorId: id } })) ||
        (await db.media.count({ where: { uid: id } }))
      )
        fail("Remove this writer’s posts and media first.");
      await db.user.delete({ where: w });
    } else
      await db.user.update({
        where: w,
        data: {
          status: op === "block" ? "blocked" : "active",
          tokens: { deleteMany: { kind: "session" } },
        },
      });
  }
  if (["category", "tag", "series"].includes(op)) {
    path = "categories";
    const data = { name, slug: slug(v("slug") || name) },
      description = v("description");
    if (!data.slug) fail("Name required");
    if (
      op === "category" &&
      v("parent") &&
      !(await db.category.count({ where: { id: v("parent"), parentId: null } }))
    )
      fail("Choose a top-level parent.");
    if (op === "category")
      await db.category.upsert({
        where,
        update: { ...data, description },
        create: { ...data, description, parentId: v("parent") || null },
      });
    if (op === "tag")
      await db.tag.upsert({ where, update: data, create: data });
    if (op === "series") {
      const values = { title: name, slug: data.slug, description };
      await db.series.upsert({
        where,
        update: values,
        create: { ...values, createdBy: u.id },
      });
    }
  }
  if (op === "page") {
    path = "pages";
    await db.page.update({ where, data: { content: clean(v("content")) } });
  }
  if (op === "settings") {
    path = "settings";
    const slots = Object.fromEntries(
      ["Header", "Sidebar", "Content", "Footer"].map((k) => [
        k,
        { enabled: !!v(k), id: v(k + "Id") },
      ]),
    );
    await db.settings.update({
      where: { id: "site" },
      data: {
        slots,
        head: v("head"),
        footer: v("footer"),
        robots: v("robots"),
        ads: v("ads"),
        submitted: !!v("submitted"),
      },
    });
  }
  if (op === "read") {
    path = "messages?id=" + id;
    await db.message.update({ where, data: { read: true } });
  }
  if (op === "media") {
    path = "media";
    for (const m of await db.media.findMany({
      where: { id: { in: f.getAll("selected").map(String) } },
    })) {
      if (await used(m.url)) continue;
      if (/^\/uploads\/[a-f0-9-]{36}\.webp$/.test(m.url))
        await rm(".uploads/" + m.url.split("/").pop(), { force: true });
      else
        await storage().send(
          new DeleteObjectCommand({
            Bucket: env.S3_BUCKET,
            Key: m.url.split("/").pop(),
          }),
        );
      await db.media.delete({ where: { id: m.id } });
    }
  }
  redirect("/admin/" + path);
}
async function used(url: string) {
  return (
    (await db.post.count({
      where: { OR: [{ image: url }, { content: { contains: url } }] },
    })) ||
    (await db.user.count({ where: { avatar: url } })) ||
    (await db.page.count({ where: { content: { contains: url } } }))
  );
}
