"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

export async function GET(request: NextRequest, { params }: { params: Promise<{ slug: string }> }) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { slug } = await params;
  const url = new URL(`${serverUrl}/api/v1/conversations/${slug}${request.nextUrl.search}`);

  const auth = await buildServerHeaders();
  const response = await fetch(url, {
    method: "GET",
    headers: auth,
  });

  if (response.status !== 200) {
    return NextResponse.error();
  }

  const data = await response.json();

  return NextResponse.json(data);
}
