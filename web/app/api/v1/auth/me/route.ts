"server-only";

import { clearSessionToken } from "base-ui/platform/cookie";
import { NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

// Returns the current user of the session cookie. The token is attached here, so it never reaches the browser
// scripts.
export async function GET() {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/auth/me`, {
    headers: auth,
  });

  if (response.status === 401) {
    // The token is expired or revoked, drop the stale cookie.
    await clearSessionToken();

    return NextResponse.json({ code: 401, message: "unauthorized" }, { status: 401 });
  }

  return NextResponse.json(await response.json());
}
