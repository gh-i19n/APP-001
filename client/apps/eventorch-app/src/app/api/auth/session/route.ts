import { runGET } from "@/app/api/auth/token/route";
import type {
  ApiResponse,
  AuthenticationResponse,
} from "@/features/authentication/types/index";
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from "@/infrastructure/session/cookie-names";
import { signMeta, verifyMeta } from "@/infrastructure/session/session-manager";
import type {
  SessionMeta,
  SetSessionBody,
} from "@/infrastructure/session/types";
import { requiredServerEnv } from "@eventorch/config/server-environment";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = requiredServerEnv(
  "BACKEND_API_URL",
  process.env.BACKEND_API_URL,
);

function getSecret(): string {
  return requiredServerEnv("SESSION_SECRET", process.env.SESSION_SECRET);
}

function cookieOptions(): {
  httpOnly: boolean;
  secure: boolean;
  sameSite: "lax";
  path: string;
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    path: "/",
  };
}

function sameOrigin(request: Request): boolean {
  const origin = request.headers.get("origin");
  return !origin || origin === new URL(request.url).origin;
}

export async function GET(): Promise<NextResponse> {
  return await runGET();
}

/** Exchange the login response's refresh token for server-authoritative session data. */
export async function POST(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request))
    return NextResponse.json({ error: "invalid origin" }, { status: 403 });
  let body: SetSessionBody;
  try {
    body = (await request.json()) as SetSessionBody;
  } catch {
    return NextResponse.json(
      { error: "invalid session body" },
      { status: 400 },
    );
  }
  const refreshToken = body?.tokens?.refreshToken;
  if (!refreshToken)
    return NextResponse.json(
      { error: "invalid session body" },
      { status: 400 },
    );

  let payload: AuthenticationResponse;
  try {
    const upstream = await fetch(
      `${BACKEND_URL}/api/v1/authentication/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      },
    );
    if (!upstream.ok)
      return NextResponse.json({ error: "invalid session" }, { status: 401 });
    const envelope =
      (await upstream.json()) as ApiResponse<AuthenticationResponse>;
    if (
      !envelope.data?.accessToken ||
      !envelope.data.refreshToken ||
      !envelope.data.user?.id ||
      !envelope.data.activeOrganization?.id
    ) {
      return NextResponse.json(
        { error: "invalid authentication response" },
        { status: 502 },
      );
    }
    payload = envelope.data;
  } catch {
    return NextResponse.json(
      { error: "authentication service unavailable" },
      { status: 502 },
    );
  }

  const activeOrganization = payload.activeOrganization;
  if (!activeOrganization)
    return NextResponse.json(
      { error: "missing organization" },
      { status: 502 },
    );
  const expiresIn = Math.max(1, Math.floor(payload.expiresIn));
  const exp = Math.floor(Date.now() / 1000) + expiresIn;
  const meta: SessionMeta = {
    id: payload.user.id,
    fullName: `${payload.user.firstName} ${payload.user.lastName}`,
    email: payload.user.email,
    organizationId: activeOrganization.id,
    organizationName: activeOrganization.name,
    orgRole: payload.orgRole,
    claims: payload.claims,
    memberships: payload.memberships,
    onboardingCompleted: payload.user.onboardingCompleted,
    userType: payload.user.userType,
    exp,
  };
  const signedMeta = await signMeta(meta, getSecret());
  const response = NextResponse.json({
    accessToken: payload.accessToken,
    expiresAt: exp,
  });
  response.cookies.set(COOKIE_ACCESS_TOKEN, payload.accessToken, {
    ...cookieOptions(),
    maxAge: expiresIn,
  });
  response.cookies.set(COOKIE_REFRESH_TOKEN, payload.refreshToken, {
    ...cookieOptions(),
    maxAge: 60 * 60 * 24 * 30,
  });
  response.cookies.set(COOKIE_SESSION_META, signedMeta, {
    ...cookieOptions(),
    httpOnly: false,
    maxAge: expiresIn,
  });
  return response;
}

/** Refresh mutable profile flags from the backend rather than signing browser claims. */
export async function PATCH(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request))
    return NextResponse.json({ error: "invalid origin" }, { status: 403 });
  const cookieStore = await cookies();
  const metaCookie = cookieStore.get(COOKIE_SESSION_META)?.value;
  const accessToken = cookieStore.get(COOKIE_ACCESS_TOKEN)?.value;
  if (!metaCookie || !accessToken)
    return NextResponse.json({ error: "no session" }, { status: 401 });
  const existing = await verifyMeta(metaCookie, getSecret());
  if (!existing)
    return NextResponse.json({ error: "invalid session" }, { status: 401 });

  try {
    const upstream = await fetch(`${BACKEND_URL}/api/v1/users/me`, {
      headers: { Authorization: `Bearer ${accessToken}` },
      cache: "no-store",
    });
    if (!upstream.ok)
      return NextResponse.json(
        { error: "unable to refresh profile" },
        { status: upstream.status },
      );
    const envelope = (await upstream.json()) as ApiResponse<{
      id: string;
      firstName: string;
      lastName: string;
      email: string;
      onboardingCompleted: boolean;
      userType: string | null;
      organization: { id: string };
    }>;
    const profile = envelope.data;
    if (
      !profile ||
      profile.id !== existing.id ||
      profile.organization?.id !== existing.organizationId
    ) {
      return NextResponse.json(
        { error: "session organization mismatch" },
        { status: 403 },
      );
    }
    const updated: SessionMeta = {
      ...existing,
      fullName: `${profile.firstName} ${profile.lastName}`,
      email: profile.email,
      onboardingCompleted: profile.onboardingCompleted,
      userType: profile.userType,
    };
    const signedMeta = await signMeta(updated, getSecret());
    const response = NextResponse.json({ status: "ok" });
    response.cookies.set(COOKIE_SESSION_META, signedMeta, {
      ...cookieOptions(),
      httpOnly: false,
      maxAge: Math.max(1, existing.exp - Math.floor(Date.now() / 1000)),
    });
    return response;
  } catch {
    return NextResponse.json(
      { error: "authentication service unavailable" },
      { status: 502 },
    );
  }
}

export async function DELETE(request: Request): Promise<NextResponse> {
  if (!sameOrigin(request))
    return NextResponse.json({ error: "invalid origin" }, { status: 403 });
  const opts = { ...cookieOptions(), maxAge: 0 };
  const response = NextResponse.json({ status: "ok" });
  response.cookies.set(COOKIE_ACCESS_TOKEN, "", opts);
  response.cookies.set(COOKIE_REFRESH_TOKEN, "", opts);
  response.cookies.set(COOKIE_SESSION_META, "", { ...opts, httpOnly: false });
  return response;
}
