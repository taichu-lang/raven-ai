"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

export async function POST(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { slug } = await params;

  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/mcp/${slug}/enable`, {
    method: "POST",
    headers: { ...auth },
    body: await request.text(),
    signal: request.signal,
  });

  const data = await response.json();

  return NextResponse.json(data);
}
