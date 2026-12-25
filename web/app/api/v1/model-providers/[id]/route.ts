"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

type Params = { params: Promise<{ id: string }> };

export async function GET(request: NextRequest, { params }: Params) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { id } = await params;
  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/model-providers/${id}`, {
    method: "GET",
    headers: auth,
    signal: request.signal,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}

export async function POST(request: NextRequest, { params }: Params) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { id } = await params;
  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/model-providers/${id}`, {
    method: "POST",
    headers: { ...auth, "Content-Type": "application/json" },
    body: await request.text(),
    signal: request.signal,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}

export async function DELETE(request: NextRequest, { params }: Params) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const { id } = await params;
  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/model-providers/${id}`, {
    method: "DELETE",
    headers: auth,
    signal: request.signal,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}
