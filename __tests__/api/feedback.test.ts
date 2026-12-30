import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { NextRequest } from "next/server";
import {
  DEFAULT_RESEND_FROM,
  escapeHtml,
  extractEmailDomain,
  resolveResendFromAddress,
  stripControlChars,
} from "@/lib/feedback-utils";
import { POST } from "@/app/api/feedback/route";

const createMock = vi.fn();
const updateMock = vi.fn();
const authMock = vi.fn();
const sendMailMock = vi.fn();
const createTransportMock = vi.fn();

vi.mock("@/lib/auth", () => ({
  auth: () => authMock(),
}));

vi.mock("@/lib/prisma", () => ({
  prisma: {
    feedback: {
      create: (...args: unknown[]) => createMock(...args),
      update: (...args: unknown[]) => updateMock(...args),
    },
  },
}));

vi.mock("nodemailer", () => ({
  default: {
    createTransport: (...args: unknown[]) => createTransportMock(...args),
  },
}));

describe("feedback-utils", () => {
  const consumerAddress = (domain: string) => `test@${domain}`;
  it("escapes HTML characters and strips unsafe control chars", () => {
    expect(escapeHtml(`<script>alert("x") & 'y'</script>`)).toBe(
      "&lt;script&gt;alert(&quot;x&quot;) &amp; &#39;y&#39;&lt;/script&gt;"
    );
    expect(stripControlChars("hello\u0000\u0007\nworld")).toBe("hello\nworld");
  });

  it("extracts email domains from bare and display-name addresses", () => {
    expect(extractEmailDomain("ChunkMaster <HELLO@ChunkMaster.app>")).toBe("chunkmaster.app");
    expect(extractEmailDomain(consumerAddress("gmail.com"))).toBe("gmail.com");
    expect(extractEmailDomain("invalid")).toBeNull();
  });

  it("rejects consumer webmail senders for Resend and keeps custom domains", () => {
    expect(resolveResendFromAddress(undefined, `ChunkMaster <${consumerAddress("gmail.com")}>`)).toBe(
      DEFAULT_RESEND_FROM
    );
    expect(resolveResendFromAddress(`Owner <${consumerAddress("yahoo.com")}>`, consumerAddress("hotmail.com"))).toBe(
      DEFAULT_RESEND_FROM
    );
    expect(resolveResendFromAddress("", "ChunkMaster <hello@chunkmaster.app>")).toBe(
      "ChunkMaster <hello@chunkmaster.app>"
    );
    expect(
      resolveResendFromAddress(
        "Feedback <feedback@chunkmaster.app>",
        `ChunkMaster <${consumerAddress("gmail.com")}>`
      )
    ).toBe("Feedback <feedback@chunkmaster.app>");
  });
});

describe("POST /api/feedback", () => {
  let fetchMock: ReturnType<typeof vi.fn>;

  beforeEach(() => {
    vi.clearAllMocks();
    authMock.mockResolvedValue(null);
    createMock.mockResolvedValue({ id: "fb_123" });
    updateMock.mockResolvedValue({ id: "fb_123", emailSent: true });
    sendMailMock.mockResolvedValue({ messageId: "smtp_123" });
    createTransportMock.mockImplementation(() => ({
      sendMail: (...args: unknown[]) => sendMailMock(...args),
    }));
    fetchMock = vi.fn(async () => ({ ok: true, text: async () => "" } as unknown as Response));
    vi.stubGlobal("fetch", fetchMock);
    vi.stubEnv("RESEND_API_KEY", "");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "");
    vi.stubEnv("MAIL_FROM", "");
    vi.stubEnv("SMTP_USER", "");
    vi.stubEnv("SMTP_PASSWORD", "");
    vi.stubEnv("SMTP_HOST", "");
    vi.stubEnv("SMTP_PORT", "");
  });

  afterEach(() => {
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
  });

  it("rejects short messages under 5 characters with 400", async () => {
    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.1",
      },
      body: JSON.stringify({ category: "bug", message: "hi" }),
    });

    const res = await POST(req);
    expect(res.status).toBe(400);
    expect(createMock).not.toHaveBeenCalled();
  });

  it("saves guest feedback to DB and sends HTML-escaped email via Resend when configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "owner@example.com");

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.2",
      },
      body: JSON.stringify({
        category: "feature",
        message: "Please add <b>pagination</b> to shadowing!",
        contactEmail: "guest@example.com",
        pageUrl: "/practice/shadowing",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: true });
    expect(createMock).toHaveBeenCalledTimes(1);
    expect(fetchMock).toHaveBeenCalledTimes(1);

    const [url, init] = fetchMock.mock.calls[0] as [string, RequestInit];
    expect(url).toBe("https://api.resend.com/emails");
    const sentPayload = JSON.parse(String(init.body)) as {
      to: string[];
      reply_to?: string;
      html: string;
    };
    expect(sentPayload.to).toEqual(["owner@example.com"]);
    expect(sentPayload.reply_to).toBe("guest@example.com");
    expect(sentPayload.html).toContain("&lt;b&gt;pagination&lt;/b&gt;");
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "fb_123" },
      data: { emailSent: true },
    });
  });

  it("saves feedback to DB without sending email when FEEDBACK_TO_EMAIL is unset", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "");
    vi.stubEnv("MAIL_FROM", "ChunkMaster <hello@chunkmaster.app>");

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.4",
      },
      body: JSON.stringify({
        category: "general",
        message: "Testing unset recipient behavior cleanly.",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: false });
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("retries Resend with onboarding@resend.dev when custom sender domain is not verified", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "owner@example.com");
    vi.stubEnv("FEEDBACK_FROM_EMAIL", "Feedback <unverified@example.org>");

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () => "The example.org domain is not verified.",
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '{"id":"re_ok"}',
      } as unknown as Response);

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.5",
      },
      body: JSON.stringify({
        category: "bug",
        message: "Sender domain retry check message.",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: true });
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const retryPayload = JSON.parse(String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body)) as {
      from: string;
      to: string[];
      html: string;
      text: string;
    };
    expect(retryPayload.from).toBe(DEFAULT_RESEND_FROM);
    expect(retryPayload.to).toEqual(["owner@example.com"]);
    expect(retryPayload.html).toContain("Sender domain retry check message.");
    expect(retryPayload.text).toContain("Sender domain retry check message.");
  });

  it("falls back to SMTP via nodemailer when Resend is unconfigured or fails", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "sender@example.com");
    vi.stubEnv("SMTP_USER", "sender@example.com");
    vi.stubEnv("SMTP_PASSWORD", "app_password_1234");
    vi.stubEnv("MAIL_FROM", "ChunkMaster <sender@example.com>");

    fetchMock.mockResolvedValueOnce({
      ok: false,
      status: 403,
      text: async () =>
        "You can only send testing emails to your own email address (sandbox@example.com).",
    } as unknown as Response);

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.6",
      },
      body: JSON.stringify({
        category: "feature",
        message: "SMTP fallback delivers directly to Gmail!",
        contactEmail: "learner@example.com",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: true });
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(createTransportMock).toHaveBeenCalledWith(
      expect.objectContaining({
        host: "smtp.gmail.com",
        port: 465,
        secure: true,
        auth: { user: "sender@example.com", pass: "app_password_1234" },
      })
    );
    expect(sendMailMock).toHaveBeenCalledWith(
      expect.objectContaining({
        from: "ChunkMaster <sender@example.com>",
        to: "sender@example.com",
        replyTo: "learner@example.com",
        html: expect.stringContaining("SMTP fallback delivers directly to Gmail!"),
        text: expect.stringContaining("SMTP fallback delivers directly to Gmail!"),
      })
    );
    expect(updateMock).toHaveBeenCalledWith({
      where: { id: "fb_123" },
      data: { emailSent: true },
    });
  });

  it("retries Resend sandbox owner fallback with full HTML when SMTP is not configured", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "sender@example.com");

    fetchMock
      .mockResolvedValueOnce({
        ok: false,
        status: 403,
        text: async () =>
          "You can only send testing emails to your own email address (sandbox@example.com).",
      } as unknown as Response)
      .mockResolvedValueOnce({
        ok: true,
        status: 200,
        text: async () => '{"id":"re_sandbox_ok"}',
      } as unknown as Response);

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.7",
      },
      body: JSON.stringify({
        category: "general",
        message: "Sandbox fallback should keep HTML body.",
        contactEmail: "guest@example.com",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: true });
    expect(createTransportMock).not.toHaveBeenCalled();
    expect(fetchMock).toHaveBeenCalledTimes(2);
    const fallbackPayload = JSON.parse(
      String((fetchMock.mock.calls[1] as [string, RequestInit])[1].body)
    ) as {
      from: string;
      to: string[];
      reply_to?: string;
      html: string;
      text: string;
    };
    expect(fallbackPayload.from).toBe(DEFAULT_RESEND_FROM);
    expect(fallbackPayload.to).toEqual(["sandbox@example.com"]);
    expect(fallbackPayload.reply_to).toBe("guest@example.com");
    expect(fallbackPayload.html).toContain("Sandbox fallback should keep HTML body.");
    expect(fallbackPayload.text).toContain("Sandbox fallback should keep HTML body.");
  });

  it("still returns 201 saved:true even if all email transports fail", async () => {
    vi.stubEnv("RESEND_API_KEY", "re_test_123");
    vi.stubEnv("FEEDBACK_TO_EMAIL", "owner@example.com");
    vi.stubEnv("SMTP_USER", "sender@example.com");
    vi.stubEnv("SMTP_PASSWORD", "bad_password");
    fetchMock.mockResolvedValue({
      ok: false,
      status: 502,
      text: async () => "Bad Gateway",
    } as unknown as Response);
    sendMailMock.mockRejectedValueOnce(new Error("Invalid login"));

    const req = new NextRequest("http://localhost:3000/api/feedback", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "x-forwarded-for": "10.0.0.3",
      },
      body: JSON.stringify({
        category: "bug",
        message: "Audio skipped on mobile Chrome.",
      }),
    });

    const res = await POST(req);
    const data = await res.json();

    expect(res.status).toBe(201);
    expect(data).toEqual({ id: "fb_123", saved: true, emailSent: false });
    expect(updateMock).not.toHaveBeenCalled();
  });

  it("rate limits after 5 submissions from the same IP", async () => {
    const makeReq = () =>
      new NextRequest("http://localhost:3000/api/feedback", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "x-forwarded-for": "10.0.0.99",
        },
        body: JSON.stringify({
          category: "general",
          message: "Great app, checking rate limit!",
        }),
      });

    for (let i = 0; i < 5; i++) {
      const r = await POST(makeReq());
      expect(r.status).toBe(201);
    }

    const sixth = await POST(makeReq());
    expect(sixth.status).toBe(429);
  });
});
