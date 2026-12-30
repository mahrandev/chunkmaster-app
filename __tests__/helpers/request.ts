import { NextRequest } from "next/server";

export function makeJsonRequest(
  url: string,
  body?: unknown,
  init: { method?: string; headers?: HeadersInit } = {}
) {
  const headers = new Headers(init.headers);
  if (body !== undefined && !headers.has("Content-Type")) {
    headers.set("Content-Type", "application/json");
  }

  return new NextRequest(url, {
    method: init.method ?? "POST",
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
}

export async function readJson<T = Record<string, unknown>>(response: Response): Promise<T> {
  return (await response.json()) as T;
}
