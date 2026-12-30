import { rejectUnsafeWrite, readApiJson } from "@/lib/api-write";
import nodemailer from "nodemailer";
import { NextRequest, NextResponse } from "next/server";
import { z } from "zod";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { handleApiError } from "@/lib/error-handler";
import {
  DEFAULT_RESEND_FROM,
  escapeHtml,
  resolveResendFromAddress,
  stripControlChars,
} from "@/lib/feedback-utils";
import {
  createSlidingWindowRateLimiter,
  getClientIp,
} from "@/lib/rate-limit";

const DEFAULT_FEEDBACK_TO_EMAIL = "";

const feedbackRateLimiter = createSlidingWindowRateLimiter({
  windowMs: 10 * 60_000, // 10 minutes
  maxRequests: 5,
});

const feedbackSchema = z.object({
  category: z.enum(["bug", "feature", "general"]).default("general"),
  message: z.string().trim().min(5, "Feedback message must be at least 5 characters").max(2000),
  contactEmail: z.string().trim().email("Invalid email address").max(200).optional().or(z.literal("")),
  pageUrl: z.string().trim().max(500).optional().default(""),
});

const CATEGORY_LABELS: Record<"bug" | "feature" | "general", string> = {
  bug: "Bug / Issue",
  feature: "Feature Idea",
  general: "General Note",
};

export async function POST(req: NextRequest) {
  const rejection = rejectUnsafeWrite(req, true);
  if (rejection) return rejection;
  try {

    const ip = getClientIp(req);
    if (feedbackRateLimiter.isRateLimited(ip)) {
      return NextResponse.json(
        { error: "Too many feedback submissions. Please wait a few minutes." },
        { status: 429 }
      );
    }

    const rawBody = await readApiJson(req).catch(() => null);
    const parsed = feedbackSchema.safeParse(rawBody);
    if (!parsed.success) {
      return NextResponse.json(
        { error: parsed.error.issues[0]?.message || "Invalid feedback input" },
        { status: 400 }
      );
    }

    const session = await auth();
    const userId = session?.user?.id ?? null;

    const cleanMessage = stripControlChars(parsed.data.message);
    if (cleanMessage.length < 5) {
      return NextResponse.json(
        { error: "Feedback message must be at least 5 characters" },
        { status: 400 }
      );
    }

    const cleanPageUrl = stripControlChars(parsed.data.pageUrl || "");
    const effectiveEmail = parsed.data.contactEmail?.trim() || session?.user?.email || null;
    const userAgent = stripControlChars((req.headers.get("user-agent") || "").slice(0, 300)) || null;

    const record = await prisma.feedback.create({
      data: {
        userId,
        category: parsed.data.category,
        message: cleanMessage,
        contactEmail: effectiveEmail,
        pageUrl: cleanPageUrl || null,
        userAgent,
        emailSent: false,
      },
      select: { id: true },
    });

    let emailSent = false;
    const feedbackToEmail = process.env.FEEDBACK_TO_EMAIL?.trim() || DEFAULT_FEEDBACK_TO_EMAIL;
    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    const smtpUser = process.env.SMTP_USER?.trim();
    const smtpPass = process.env.SMTP_PASSWORD?.trim();

    if (feedbackToEmail && (resendApiKey || (smtpUser && smtpPass))) {
      const categoryLabel = CATEGORY_LABELS[parsed.data.category];
      const safeCategory = escapeHtml(categoryLabel);
      const safeMessage = escapeHtml(cleanMessage).replaceAll("\n", "<br/>");
      const safeEmail = escapeHtml(effectiveEmail || "Guest / Not provided");
      const safeUserId = escapeHtml(userId || "Guest");
      const safePage = escapeHtml(cleanPageUrl || "/");

      const subject = `[ChunkMaster ${categoryLabel}] User Feedback`;
      const textBody = [
        `Category: ${categoryLabel}`,
        `User ID: ${userId || "Guest"}`,
        `Contact Email: ${effectiveEmail || "Not provided"}`,
        `Page: ${cleanPageUrl || "/"}`,
        "",
        cleanMessage,
      ].join("\n");
      const htmlBody = `
              <div style="font-family:system-ui,-apple-system,sans-serif;max-width:600px;margin:0 auto;padding:20px;border:1px solid #e5e7eb;border-radius:12px;">
                <h2 style="margin-top:0;color:#2563eb;">ChunkMaster Feedback (${safeCategory})</h2>
                <p style="font-size:13px;color:#4b5563;">
                  <strong>From:</strong> ${safeEmail}<br/>
                  <strong>User ID:</strong> ${safeUserId}<br/>
                  <strong>Page:</strong> ${safePage}
                </p>
                <div style="background:#f9fafb;padding:16px;border-radius:8px;border:1px solid #e5e7eb;color:#111827;line-height:1.6;">
                  ${safeMessage}
                </div>
              </div>
            `;

      const sendViaResend = async (from: string, to: string) =>
        fetch("https://api.resend.com/emails", {
          method: "POST",
          headers: {
            Authorization: `Bearer ${resendApiKey}`,
            "Content-Type": "application/json",
          },
          body: JSON.stringify({
            from,
            to: [to],
            ...(effectiveEmail ? { reply_to: effectiveEmail } : {}),
            subject,
            text: textBody,
            html: htmlBody,
          }),
        });

      const markEmailSent = async () => {
        emailSent = true;
        await prisma.feedback.update({
          where: { id: record.id },
          data: { emailSent: true },
        });
      };

      let fallbackOwnerEmail: string | null = null;

      // Tier 1: Resend API
      if (resendApiKey) {
        try {
          const fromAddress = resolveResendFromAddress(
            process.env.FEEDBACK_FROM_EMAIL,
            process.env.MAIL_FROM
          );
          let resendRes = await sendViaResend(fromAddress, feedbackToEmail);

          if (resendRes.ok) {
            await markEmailSent();
          } else {
            let errText = await resendRes.text().catch(() => "");

            if (
              resendRes.status === 403 &&
              fromAddress !== DEFAULT_RESEND_FROM &&
              /domain is not verified/i.test(errText)
            ) {
              resendRes = await sendViaResend(DEFAULT_RESEND_FROM, feedbackToEmail);
              if (resendRes.ok) {
                await markEmailSent();
              } else {
                errText = await resendRes.text().catch(() => "");
              }
            }

            if (!emailSent) {
              const ownerMatch = errText.match(
                /only send testing emails to your own email address \(([^)]+@[^)]+)\)/i
              );
              const matchedOwner = ownerMatch?.[1]?.trim();

              if (
                resendRes.status === 403 &&
                matchedOwner &&
                matchedOwner.toLowerCase() !== feedbackToEmail.toLowerCase()
              ) {
                fallbackOwnerEmail = matchedOwner;
              } else {
                console.warn(
                  "[Feedback] Resend API returned non-OK:",
                  resendRes.status
                );
              }
            }
          }
        } catch {
          console.warn("[Feedback] Resend delivery failed (DB record kept).");
        }
      }

      // Tier 2: SMTP via nodemailer
      if (!emailSent && smtpUser && smtpPass) {
        try {
          const smtpHost = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
          const smtpPort = Number(process.env.SMTP_PORT) || 465;
          const transporter = nodemailer.createTransport({
            host: smtpHost,
            port: smtpPort,
            secure: smtpPort === 465,
            auth: {
              user: smtpUser,
              pass: smtpPass,
            },
            connectionTimeout: 8000,
            greetingTimeout: 8000,
            socketTimeout: 10000,
          });

          await transporter.sendMail({
            from: process.env.MAIL_FROM?.trim() || `ChunkMaster Feedback <${smtpUser}>`,
            to: feedbackToEmail,
            ...(effectiveEmail ? { replyTo: effectiveEmail } : {}),
            subject,
            text: textBody,
            html: htmlBody,
          });
          await markEmailSent();
        } catch {
          console.warn("[Feedback] SMTP delivery failed (DB record kept).");
        }
      }

      // Tier 3: Resend sandbox owner fallback
      if (!emailSent && resendApiKey && fallbackOwnerEmail) {
        try {
          const retryRes = await sendViaResend(DEFAULT_RESEND_FROM, fallbackOwnerEmail);
          if (retryRes.ok) {
            await markEmailSent();
            console.warn("[Feedback] Delivered via configured sandbox fallback.");
          } else {
            console.warn(
              "[Feedback] Resend sandbox fallback returned non-OK:",
              retryRes.status
            );
          }
        } catch {
          console.warn("[Feedback] Resend sandbox fallback failed (DB record kept).");
        }
      }
    }

    return NextResponse.json(
      { id: record.id, saved: true, emailSent },
      { status: 201 }
    );
  } catch (error) {
    return handleApiError(error, "Failed to submit feedback");
  }
}
