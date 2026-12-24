import { NextResponse } from "next/server";
import { Resend } from "resend";
import { getSpamReasons, SPAM_SUBJECT_PREFIX } from "@/lib/spam";

export const runtime = "nodejs";

const EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

/**
 * The form posts a `source` so Android notify-me signups are distinguishable
 * from the original pre-launch waitlist they share an endpoint with. It lands
 * in a mail subject, so it is looked up rather than interpolated — an
 * allow-list keeps a caller from writing their own subject line, and an
 * unknown value degrades to the generic label instead of being rejected.
 */
const SOURCE_LABELS: Record<string, string> = {
  android_notify: "Android notify-me signup",
  // The site stopped sending this when the app shipped, but a browser holding
  // an old JS bundle still can, so the label outlives the funnel.
  waitlist: "New waitlist signup",
};

const DEFAULT_SOURCE_LABEL = "New signup";

export async function POST(request: Request) {
  const apiKey = process.env.RESEND_API_KEY;
  const notifyEmail = process.env.NOTIFY_EMAIL;
  const fromEmail = process.env.RESEND_FROM;

  if (!apiKey || !notifyEmail || !fromEmail) {
    console.error("waitlist: missing env vars", {
      hasKey: Boolean(apiKey),
      hasNotify: Boolean(notifyEmail),
      hasFrom: Boolean(fromEmail),
    });
    return NextResponse.json(
      { error: "Server not configured." },
      { status: 500 },
    );
  }

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON." }, { status: 400 });
  }

  const email = typeof (body as { email?: unknown })?.email === "string"
    ? (body as { email: string }).email.trim()
    : "";

  if (!email || !EMAIL_RE.test(email) || email.length > 254) {
    return NextResponse.json({ error: "Invalid email." }, { status: 400 });
  }

  const rawSource = (body as { source?: unknown })?.source;
  const label =
    (typeof rawSource === "string" ? SOURCE_LABELS[rawSource] : undefined) ??
    DEFAULT_SOURCE_LABEL;

  // Tags the email only. Suspicious submissions are still delivered.
  const spamReasons = await getSpamReasons(body, email);

  const resend = new Resend(apiKey);
  const subject = `${spamReasons.length ? SPAM_SUBJECT_PREFIX : ""}[Opinionly] ${label}`;
  const html = `
    <h2>${escapeHtml(label)}</h2>
    <p><strong>Email:</strong> ${escapeHtml(email)}</p>
    <p style="color:#888;font-size:12px;">Sent from opinionly.io waitlist form.</p>
    ${spamReasons.length ? `<p style="color:#888;font-size:12px;">Marked as likely spam: ${spamReasons.join("; ")}.</p>` : ""}
  `;

  try {
    const { error } = await resend.emails.send({
      from: fromEmail,
      to: notifyEmail,
      subject,
      html,
      replyTo: email,
    });

    if (error) {
      console.error("waitlist: resend error", error);
      return NextResponse.json(
        { error: "Failed to send. Try again." },
        { status: 502 },
      );
    }

    console.log("waitlist: signup", { label, spamReasons });
    return NextResponse.json({ ok: true });
  } catch (err) {
    console.error("waitlist: unexpected error", err);
    return NextResponse.json(
      { error: "Failed to send. Try again." },
      { status: 502 },
    );
  }
}

function escapeHtml(s: string) {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}
