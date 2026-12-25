"server-only";

import { NextRequest, NextResponse } from "next/server";

import { appHeaders } from "@/platform/header";

// Passes the login request through to the backend. Persisting the returned token is done by the client via
// `tokenStore` (see `app/actions/session.ts`).
export async function POST(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const response = await fetch(`${serverUrl}/api/v1/auth/login`, {
    method: "POST",
    headers: { ...appHeaders, "Content-Type": "application/json" },
    body: await request.text(),
  });

  return NextResponse.json(await response.json());
}
