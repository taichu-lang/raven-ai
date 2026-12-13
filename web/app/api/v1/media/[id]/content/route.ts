"server-only";

import { NextRequest, NextResponse } from "next/server";

// Streams the content of a media. The signature of the url authorizes it, so no auth header is added: the url
// keeps working wherever the <img> tag loads it from.
export async function GET(request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { id } = await params;
  const url = new URL(`${serverUrl}/api/v1/media/${encodeURIComponent(id)}/content`);

  request.nextUrl.searchParams.forEach((value, key) => {
    url.searchParams.set(key, value);
  });

  const upstream = await fetch(url, { method: "GET" });

  if (!upstream.ok) {
    return new NextResponse(null, { status: upstream.status });
  }

  const headers = new Headers({
    "Content-Type": upstream.headers.get("Content-Type") ?? "application/octet-stream",
    "Cache-Control": upstream.headers.get("Cache-Control") ?? "private, max-age=3600",
  });
  // A document is served inline with its file name, so a pdf opens in the browser viewer.
  const disposition = upstream.headers.get("Content-Disposition");

  if (disposition) {
    headers.set("Content-Disposition", disposition);
  }

  return new Response(upstream.body, { status: 200, headers });
}
