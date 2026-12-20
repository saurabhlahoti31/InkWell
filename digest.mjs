import { PrismaClient } from "@prisma/client";
import nodemailer from "nodemailer";
const db = new PrismaClient(),
  env = process.env;
try {
  const posts = await db.post.findMany({
    where: {
      status: "published",
      published: { gte: new Date(Date.now() - 7 * 86400000) },
    },
    orderBy: { published: "desc" },
  });
  if (posts.length) {
    const text = posts
      .map((p) => p.title + "\n" + env.SITE_URL + "/blog/" + p.slug)
      .join("\n\n");
    if (!process.argv.includes("--send")) console.log(text);
    else {
      const mail = nodemailer.createTransport(env.SMTP_URL);
      for (const sub of await db.subscriber.findMany())
        await mail.sendMail({
          from: env.MAIL_FROM,
          to: sub.email,
          subject: "This week in Inkwell",
          text:
            text +
            "\n\nUnsubscribe: " +
            env.SITE_URL +
            "/unsubscribe?key=" +
            sub.key,
        });
    }
  }
} finally {
  await db.$disconnect();
}
