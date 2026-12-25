"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/billing/transactions${request.nextUrl.search}`, {
    method: "GET",
    headers: auth,
    signal: request.signal,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}
