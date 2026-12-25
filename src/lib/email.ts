import "server-only";
import nodemailer, { type Transporter } from "nodemailer";
import { SITE } from "@/lib/site";

let transporter: Transporter | null = null;

export function isEmailConfigured() {
  return Boolean(process.env.SMTP_HOST && process.env.SMTP_USER && process.env.SMTP_PASS);
}

function getTransporter() {
  if (!transporter) {
    const port = Number(process.env.SMTP_PORT || 587);
    const secure =
      process.env.SMTP_SECURE !== undefined
        ? process.env.SMTP_SECURE === "true"
        : port === 465;
    transporter = nodemailer.createTransport({
      host: process.env.SMTP_HOST,
      port,
      secure,
      auth: { user: process.env.SMTP_USER, pass: process.env.SMTP_PASS },
    });
  }
  return transporter;
}

function esc(s: string) {
  return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c]!);
}

function layout(title: string, body: string) {
  return `<!doctype html><html><body style="margin:0;background:#f8fafc;font-family:Inter,Arial,sans-serif;color:#172033">
  <table width="100%" cellpadding="0" cellspacing="0" style="padding:24px 12px"><tr><td align="center">
  <table width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;overflow:hidden;border:1px solid #e2e8f0">
  <tr><td style="background:#142b52;padding:20px 28px;color:#fff;font-weight:700;font-size:16px;letter-spacing:.3px">${esc(SITE.name)}</td></tr>
  <tr><td style="padding:28px"><h1 style="margin:0 0 16px;font-size:20px;color:#142b52">${esc(title)}</h1>${body}</td></tr>
  <tr><td style="padding:16px 28px;background:#f1f5f9;font-size:12px;color:#5b6578">${esc(SITE.address.line1)}, ${esc(SITE.address.locality)}, ${esc(SITE.address.city)} — ${SITE.address.pin} · ${esc(SITE.phones.join(", "))}</td></tr>
  </table></td></tr></table></body></html>`;
}

function button(href: string, label: string) {
  return `<p style="margin:24px 0"><a href="${esc(href)}" style="background:#f59e0b;color:#172033;text-decoration:none;font-weight:600;padding:12px 22px;border-radius:10px;display:inline-block">${esc(label)}</a></p>`;
}

async function send(to: string, subject: string, html: string, replyTo?: string) {
  if (!isEmailConfigured()) {
    if (process.env.NODE_ENV !== "production") {
      console.info(`[email:dev] To: ${to} | Subject: ${subject}\n${html.replace(/<[^>]+>/g, " ").replace(/\s+/g, " ").slice(0, 600)}`);
    } else {
      console.warn(`[email] SMTP not configured — skipped "${subject}" to ${to}`);
    }
    return false;
  }
  try {
    await getTransporter().sendMail({
      from: process.env.SMTP_FROM || process.env.EMAIL_FROM || `"${SITE.shortName}" <${process.env.SMTP_USER}>`,
      to,
      subject,
      html,
      ...(replyTo ? { replyTo } : {}),
    });
    return true;
  } catch (err) {
    console.error("[email] send failed:", (err as Error).message);
    return false;
  }
}

const notifyTo = () => process.env.INSTITUTE_NOTIFY_EMAIL || SITE.email;
const baseUrl = () => (process.env.NEXT_PUBLIC_SITE_URL || "https://omsai.notexia.in").replace(/\/$/, "");

export function sendEnquiryNotification(e: { fullName: string; phone: string; email?: string; courseInterested?: string; subject?: string; message: string }) {
  const rows = [
    ["Name", e.fullName],
    ["Mobile", e.phone],
    ["Email", e.email || "—"],
    ["Course", e.courseInterested || "—"],
    ["Subject", e.subject || "—"],
  ]
    .map(([k, v]) => `<tr><td style="padding:6px 12px 6px 0;color:#5b6578;font-size:14px">${k}</td><td style="padding:6px 0;font-size:14px;font-weight:600">${esc(v!)}</td></tr>`)
    .join("");
  const html = layout(
    "New website enquiry",
    `<table>${rows}</table><p style="margin-top:16px;padding:16px;background:#f8fafc;border-radius:10px;font-size:14px;line-height:1.6;white-space:pre-wrap">${esc(e.message)}</p>${button(`${baseUrl()}/admin/enquiries`, "Open in admin dashboard")}`,
  );
  return send(notifyTo(), `New enquiry from ${e.fullName}`, html, e.email || undefined);
}

export function sendApplicationNotification(a: { studentName: string; studentPhone: string; course: string; duration: string }) {
  const html = layout(
    "New course application",
    `<p style="font-size:14px;line-height:1.7"><strong>${esc(a.studentName)}</strong> (${esc(a.studentPhone)}) applied for <strong>${esc(a.course)}</strong> — ${esc(a.duration)}.</p>${button(`${baseUrl()}/admin/students?tab=applications`, "Review application")}`,
  );
  return send(notifyTo(), `New application: ${a.course}`, html);
}

export function sendPasswordResetEmail(to: string, name: string, token: string, origin?: string) {
  const root = (origin || baseUrl()).replace(/\/$/, "");
  const link = `${root}/reset-password?token=${encodeURIComponent(token)}`;
  const html = layout(
    "Reset your password",
    `<p style="font-size:14px;line-height:1.7">Hello ${esc(name)},</p><p style="font-size:14px;line-height:1.7">We received a request to reset your password. This link is valid for 30 minutes.</p>${button(link, "Reset password")}<p style="font-size:12px;color:#5b6578">If you did not request this, you can safely ignore this email.</p>`,
  );
  return send(to, "Reset your password", html);
}

export function sendVerificationEmail(to: string, name: string, token: string) {
  const link = `${baseUrl()}/verify-email?token=${encodeURIComponent(token)}`;
  const html = layout(
    "Verify your email address",
    `<p style="font-size:14px;line-height:1.7">Hello ${esc(name)}, welcome to ${esc(SITE.shortName)}!</p><p style="font-size:14px;line-height:1.7">Please confirm your email address to secure your account.</p>${button(link, "Verify email")}`,
  );
  return send(to, "Verify your email address", html);
}

export function sendBatchNotificationEmail(
  to: string,
  studentName: string,
  title: string,
  message: string,
) {
  const html = layout(
    title,
    `<p style="font-size:14px;line-height:1.7">Hello ${esc(studentName)},</p><p style="font-size:14px;line-height:1.7">${esc(message)}</p>${button(`${baseUrl()}/student/dashboard`, "View My Batch & Timetable")}`,
  );
  return send(to, title, html);
}

export function sendMaterialNotificationEmail(
  to: string,
  studentName: string,
  title: string,
  message: string,
  linkPath = "/student/materials",
) {
  const html = layout(
    title,
    `<p style="font-size:14px;line-height:1.7">Hello ${esc(studentName)},</p><p style="font-size:14px;line-height:1.7">${esc(message)}</p>${button(`${baseUrl()}${linkPath}`, "Open Learning Resources")}`,
  );
  return send(to, `${title} — ${SITE.name}`, html);
}
