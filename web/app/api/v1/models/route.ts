"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const url = new URL(`${serverUrl}/api/v1/models${request.nextUrl.search}`);

  // With a session the list also carries the models of the user's custom providers.
  const auth = await buildServerHeaders();
  const response = await fetch(url, {
    method: "GET",
    headers: auth,
  });

  // An expired session is answered with a 401, which the client needs to see to clear it.
  return NextResponse.json(await response.json(), { status: response.status });
}
