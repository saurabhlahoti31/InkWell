import nodemailer from "nodemailer";
import { base, env } from "../lib";

export function mailTransport() {
  if (!env.MAIL_FROM) return null;
  if (env.SMTP_URL) return nodemailer.createTransport(env.SMTP_URL);
  const pass = env.GMAIL_APP_PASSWORD?.replace(/\s/g, "");
  if (!pass) return null;
  return nodemailer.createTransport({
    service: "gmail",
    auth: { user: env.MAIL_FROM, pass },
    connectionTimeout: 10000,
    socketTimeout: 15000,
  });
}

export async function notifySignup(writer: { name: string; email: string }) {
  const transport = mailTransport();
  const admin = env.SIGNUP_NOTIFY_TO || env.MAIL_FROM;
  if (!transport || !admin) {
    console.warn(
      "Signup emails skipped: configure SMTP_URL or GMAIL_APP_PASSWORD and MAIL_FROM.",
    );
    return;
  }
  const from = { name: "Inkwell", address: env.MAIL_FROM! };
  const remote = !["localhost", "127.0.0.1", "[::1]"].includes(
    new URL(base).hostname,
  );
  const messages = [
    {
      to: { address: writer.email, name: "" },
      subject: "Welcome to Inkwell",
      text: [
        "Welcome to Inkwell!",
        "Your writer account is ready. Open your dashboard and choose New blog post to start a draft. When you submit a story, an editor will review it before publication.",
        remote ? base + "/writer" : "",
        "If you didn’t create this account, please reply to let us know.",
      ]
        .filter(Boolean)
        .join("\n\n"),
    },
    {
      to: { address: admin, name: "" },
      subject: "New writer registration on Inkwell",
      text: [
        "A new writer registered on Inkwell.",
        "Name: " + writer.name.replace(/[\r\n]/g, " ").slice(0, 150),
        "Email (unverified): " + writer.email,
        "Manage writers: " + base + "/admin/writers",
      ].join("\n"),
    },
  ];
  // Keep each message private and independent if one address is rejected.
  const results = await Promise.allSettled(
    messages.map((msg) => transport.sendMail({ from, ...msg })),
  );
  results.forEach((result, i) => {
    if (result.status === "rejected" || !result.value.accepted.length)
      console.warn("Signup email failed:", i === 0 ? "writer" : "admin");
  });
}
