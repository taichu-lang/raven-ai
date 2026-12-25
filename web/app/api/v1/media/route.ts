"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

// Lists the media library of the user.
export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const url = new URL(`${serverUrl}/api/v1/media${request.nextUrl.search}`);

  const auth = await buildServerHeaders();
  const response = await fetch(url, { method: "GET", headers: auth });

  return NextResponse.json(await response.json(), { status: response.status });
}

// Uploads an image: the multipart body is streamed through as it is.
export async function POST(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const headers = new Headers(await buildServerHeaders());

  headers.set("Content-Type", request.headers.get("Content-Type") ?? "");
  const response = await fetch(`${serverUrl}/api/v1/media`, {
    method: "POST",
    headers,
    body: request.body,
    // Required by node fetch to send a stream body.
    duplex: "half",
  } as RequestInit);

  return NextResponse.json(await response.json(), { status: response.status });
}
