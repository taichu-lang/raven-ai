"server-only";

import { NextRequest, NextResponse } from "next/server";

import { buildServerHeaders } from "@/platform/header";

async function forward(method: "GET" | "DELETE", id: string) {
  const serverUrl = process.env.SERVER_URL;

  if (!serverUrl) {
    return NextResponse.error();
  }

  const auth = await buildServerHeaders();
  const response = await fetch(`${serverUrl}/api/v1/media/${encodeURIComponent(id)}`, {
    method,
    headers: auth,
  });

  return NextResponse.json(await response.json(), { status: response.status });
}

export async function GET(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return forward("GET", (await params).id);
}

export async function DELETE(_request: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  return forward("DELETE", (await params).id);
}
