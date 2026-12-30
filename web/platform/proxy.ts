import "server-only";

import type { NextRequest } from "next/server";

import { buildServerHeaders } from "./header";

/**
 * Forwards a request to the same path of the api server on behalf of the session user, with its query and body,
 * and returns the json answer with its status.
 */
export async function forwardToServer(request: NextRequest): Promise<Response> {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return Response.error();
  }

  const headers = await buildServerHeaders();
  const body = await request.text();
  const { pathname, search } = request.nextUrl;
  const response = await fetch(`${serverUrl}${pathname}${search}`, {
    method: request.method,
    headers: body ? { ...headers, "Content-Type": "application/json" } : headers,
    body: body || undefined,
    signal: request.signal,
  });

  return new Response(response.body, {
    status: response.status,
    headers: { "Content-Type": response.headers.get("Content-Type") ?? "application/json" },
  });
}
