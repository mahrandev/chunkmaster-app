import { NextRequest } from "next/server";
import { handlers } from "@/lib/auth";
import {
  buildSessionHintClearCookieHeader,
  buildSessionHintSetCookieHeader,
} from "@/lib/session-hint";

function appendSessionHintCookie(req: NextRequest, res: Response): Response {
  const setCookies =
    typeof res.headers.getSetCookie === "function"
      ? res.headers.getSetCookie()
      : [];
  if (setCookies.length === 0) return res;

  let hasSessionSet = false;
  let hasSessionClear = false;
  for (const cookie of setCookies) {
    if (!cookie.includes("authjs.session-token=")) continue;
    const isClear =
      /Max-Age=0\b/i.test(cookie) ||
      /Expires=Thu, 01 Jan 1970/i.test(cookie) ||
      /authjs\.session-token=;/i.test(cookie);
    if (isClear) {
      hasSessionClear = true;
    } else {
      hasSessionSet = true;
    }
  }

  if (!hasSessionSet && !hasSessionClear) return res;

  const cloned = new Response(res.body, {
    status: res.status,
    statusText: res.statusText,
    headers: new Headers(res.headers),
  });
  const isSecure = req.nextUrl.protocol === "https:" || process.env.NODE_ENV === "production";
  if (hasSessionSet) {
    cloned.headers.append("Set-Cookie", buildSessionHintSetCookieHeader(isSecure));
  } else if (hasSessionClear) {
    cloned.headers.append("Set-Cookie", buildSessionHintClearCookieHeader());
  }
  return cloned;
}

export async function GET(req: NextRequest) {
  const res = await handlers.GET(req);
  return appendSessionHintCookie(req, res);
}

export async function POST(req: NextRequest) {
  const res = await handlers.POST(req);
  return appendSessionHintCookie(req, res);
}
