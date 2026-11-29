import {
  backendUrl,
  type ApiEnvelope,
} from "@/infrastructure/http/supplier-server";
import { NextResponse } from "next/server";

function sameOrigin(request: Request) {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

async function relay(request: Request, endpoint: string) {
  if (!sameOrigin(request))
    return NextResponse.json(
      { message: "Invalid request origin." },
      { status: 403 },
    );
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json(
      { message: "Check the form and try again." },
      { status: 400 },
    );
  }
  try {
    const upstream = await fetch(
      `${backendUrl}/api/v1/authentication/${endpoint}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(body),
        cache: "no-store",
      },
    );
    const envelope = (await upstream.json()) as ApiEnvelope<unknown>;
    return NextResponse.json(
      { message: envelope.message ?? null },
      { status: upstream.status },
    );
  } catch {
    return NextResponse.json(
      { message: "Password recovery is unavailable. Try again later." },
      { status: 502 },
    );
  }
}

export async function POST(request: Request) {
  return relay(request, "request-password-reset");
}

export async function PATCH(request: Request) {
  return relay(request, "reset-password");
}
