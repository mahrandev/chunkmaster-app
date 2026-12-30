import { NextResponse } from "next/server";
import * as Sentry from "@sentry/nextjs";

export function handleApiError(error: unknown, contextMessage?: string) {
  // Callers supply a fixed description. Provider and database exceptions can
  // contain full inputs and credentials even when the HTTP response is safe.
  const category = error instanceof TypeError ? "TypeError" :
    error instanceof SyntaxError ? "SyntaxError" : "Error";
  const message = `[API ${category}] ${contextMessage || "Unexpected API failure"}`;
  Sentry.captureMessage(message, "error");
  console.error(message);

  return NextResponse.json(
    { error: contextMessage || "An unexpected error occurred. Please try again later." },
    { status: 500 }
  );
}
