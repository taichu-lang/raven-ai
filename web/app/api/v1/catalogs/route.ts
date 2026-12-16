"server-only";

import { buildAuthHeader } from "base-ui/platform/cookie";
import { NextRequest, NextResponse } from "next/server";

// Lists the models a custom provider may serve.
export async function GET(request: NextRequest) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const auth = await buildAuthHeader();
  const response = await fetch(`${serverUrl}/api/v1/catalogs`, {
    method: "GET",
    headers: auth,
    signal: request.signal,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}
