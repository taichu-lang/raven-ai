"server-only";

import { NextRequest, NextResponse } from "next/server";

import { appHeaders } from "@/platform/header";

export async function POST(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const response = await fetch(`${serverUrl}/api/v1/auth/otp/verify`, {
    method: "POST",
    headers: { ...appHeaders, "Content-Type": "application/json" },
    body: await request.text(),
  });

  return NextResponse.json(await response.json());
}
