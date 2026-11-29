import {
  backendUrl,
  clearSessionCookies,
  setSessionCookies,
  supplierRequest,
  type ApiEnvelope,
  type AuthPayload,
} from "@/infrastructure/http/supplier-server";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

export async function GET() {
  return supplierRequest("me");
}

export async function POST(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { message: "Invalid request origin." },
      { status: 403 },
    );
  }
  let body: Record<string, unknown>;
  try {
    body = (await request.json()) as Record<string, unknown>;
  } catch {
    return NextResponse.json(
      { message: "Check the form and try again." },
      { status: 400 },
    );
  }
  const mode = body?.mode;
  if (mode !== "login" && mode !== "register") {
    return NextResponse.json(
      { message: "Choose sign in or registration." },
      { status: 400 },
    );
  }
  const endpoint =
    mode === "register"
      ? "/api/v1/supplier-network/register"
      : "/api/v1/authentication/login";
  const upstream = await fetch(`${backendUrl}${endpoint}`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body),
    cache: "no-store",
  });
  const result = (await upstream.json()) as ApiEnvelope<AuthPayload>;
  if (!upstream.ok || !result.data) {
    return NextResponse.json(
      { message: result.message ?? "Unable to access this account." },
      { status: upstream.status },
    );
  }
  if (result.data.user.userType !== "SUPPLIER") {
    return NextResponse.json(
      {
        message:
          "Use your Eventorch planner account to sign in to the planner app.",
      },
      { status: 403 },
    );
  }
  const profile = await fetch(`${backendUrl}/api/v1/supplier-network/me`, {
    headers: { Authorization: `Bearer ${result.data.accessToken}` },
    cache: "no-store",
  });
  if (!profile.ok) {
    return NextResponse.json(
      { message: "This account has no supplier profile." },
      { status: 403 },
    );
  }
  const response = NextResponse.json({
    businessName: result.data.activeOrganization.name,
  });
  setSessionCookies(response, result.data);
  return response;
}

export async function DELETE(request: Request) {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json(
      { message: "Invalid request origin." },
      { status: 403 },
    );
  }
  const refreshToken = (await cookies()).get(
    "eventorch_supplier_refresh",
  )?.value;
  if (refreshToken) {
    await fetch(`${backendUrl}/api/v1/authentication/logout`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken }),
      cache: "no-store",
    }).catch(() => undefined);
  }
  const response = NextResponse.json({ status: "ok" });
  clearSessionCookies(response);
  return response;
}
