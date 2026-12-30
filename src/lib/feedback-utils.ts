export const DEFAULT_RESEND_FROM = "ChunkMaster Feedback <onboarding@resend.dev>";

export const CONSUMER_WEBMAIL_DOMAINS = new Set([
  "gmail.com",
  "googlemail.com",
  "yahoo.com",
  "outlook.com",
  "hotmail.com",
  "live.com",
  "icloud.com",
  "me.com",
  "aol.com",
  "proton.me",
  "protonmail.com",
]);

export function escapeHtml(input: string): string {
  return input
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;")
    .replaceAll("'", "&#39;");
}

export function stripControlChars(input: string): string {
  return input.replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F\u007F]/g, "");
}

export function extractEmailDomain(address: string): string | null {
  const trimmed = address.trim();
  if (!trimmed) return null;

  const angleMatch = trimmed.match(/<([^>]+)>/);
  const email = (angleMatch ? angleMatch[1] : trimmed).trim();
  const atIndex = email.lastIndexOf("@");
  if (atIndex === -1 || atIndex === email.length - 1) return null;

  const domain = email.slice(atIndex + 1).trim().toLowerCase();
  return domain || null;
}

export function resolveResendFromAddress(
  feedbackFromEmail?: string | null,
  mailFrom?: string | null
): string {
  const candidates = [feedbackFromEmail?.trim(), mailFrom?.trim()];
  for (const candidate of candidates) {
    if (!candidate) continue;
    const domain = extractEmailDomain(candidate);
    if (domain && !CONSUMER_WEBMAIL_DOMAINS.has(domain)) {
      return candidate;
    }
  }
  return DEFAULT_RESEND_FROM;
}
