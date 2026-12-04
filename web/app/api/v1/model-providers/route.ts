"server-only";

import { buildAuthHeader } from "base-ui/platform/cookie";
import { NextRequest, NextResponse } from "next/server";

export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;
  if (!serverUrl) {
    console.log("server url is required.");
    return NextResponse.error();
  }

  const auth = await buildAuthHeader();
  const response = await fetch(`${serverUrl}/api/v1/model-providers`, {
    method: "GET",
    headers: auth,
    signal: request.signal,
  });

  return NextResponse.json(await response.json());
}

export async function POST(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;
  if (!serverUrl) {
    console.log("server url is required.");
    return NextResponse.error();
  }

  const auth = await buildAuthHeader();
  const response = await fetch(`${serverUrl}/api/v1/model-providers`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: await request.text(),
    signal: request.signal,
  });

  return NextResponse.json(await response.json());
}
