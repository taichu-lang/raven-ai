"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const params = request.nextUrl.searchParams;
  const url = new URL(`${serverUrl}/api/v1/mcp`);

  params.forEach((value, key) => {
    url.searchParams.set(key, value);
  });

  const auth = await buildServerHeaders();
  // TODO(Leo): pass request.signal here ?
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
