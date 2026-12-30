import * as Sentry from "@sentry/nextjs";

const tracesSampleRate = Number(
  process.env.SENTRY_TRACES_SAMPLE_RATE ??
    process.env.NEXT_PUBLIC_SENTRY_TRACES_SAMPLE_RATE ??
    (process.env.NODE_ENV === "production" ? 0.1 : 1.0)
);

function filterApiEvent<T extends Sentry.Event>(event: T): T | null {
  const routes = [event.request?.url, event.transaction];
  if (routes.some(path => path?.includes("/api/discord/"))) return null;
  if (routes.some(path => path?.includes("/api/"))) {
    // Keep the route template and timing, never attach the raw request.
    event.request = { method: event.request?.method };
    delete event.breadcrumbs;
    delete event.user;
  }
  return event;
}

Sentry.init({
  beforeSend: filterApiEvent,
  beforeSendTransaction: filterApiEvent,
  dsn: process.env.NEXT_PUBLIC_SENTRY_DSN || process.env.SENTRY_DSN || "",
  tracesSampleRate: Number.isFinite(tracesSampleRate) ? tracesSampleRate : 0.1,
  debug: false,
});
