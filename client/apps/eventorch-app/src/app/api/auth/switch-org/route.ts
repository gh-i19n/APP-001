import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from "@/infrastructure/session/cookie-names";
import { signMeta } from "@/infrastructure/session/session-manager";
import type { MembershipSummary } from "@/infrastructure/session/types";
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

/**
 * Rotates the session onto another organization the identity belongs to. The
 * backend validates the membership, revokes the old token pair, and returns a
 * new org-pinned pair; we reset all three cookies from that response.
 */
export async function POST(request: Request): Promise<NextResponse> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(COOKIE_REFRESH_TOKEN)?.value;
  if (!refreshToken) {
    return NextResponse.json({ error: "no refresh token" }, { status: 401 });
  }

  const { organizationId } = (await request.json()) as {
    organizationId?: string;
  };
  if (!organizationId) {
    return NextResponse.json(
      { error: "organizationId required" },
      { status: 400 },
    );
  }

  const backendRes = await fetch(
    `${BACKEND_URL}/api/v1/authentication/switch-organization`,
    {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ refreshToken, organizationId }),
      cache: "no-store",
    },
  );

  if (!backendRes.ok) {
    return NextResponse.json({ error: "switch failed" }, { status: 400 });
  }

  const json = await backendRes.json();
  const payload = json.data;
  if (!payload?.accessToken || !payload?.refreshToken || !payload?.user) {
    return NextResponse.json(
      { error: "invalid switch response" },
      { status: 502 },
    );
  }

  const accessExpiresIn = payload.expiresIn as number;
  const metaExp = Math.floor(Date.now() / 1000) + accessExpiresIn;
  const activeOrg = payload.activeOrganization as
    | { id: string; name: string | null; slug: string | null }
    | null
    | undefined;
  const metaPayload = {
    id: payload.user.id as string,
    fullName: `${payload.user.firstName as string} ${payload.user.lastName as string}`,
    email: payload.user.email as string,
    organizationId: activeOrg?.id ?? null,
    organizationName: activeOrg?.name ?? null,
    orgRole: (payload.orgRole as string | null) ?? null,
    claims: (payload.claims as string[]) ?? [],
    memberships: (payload.memberships as MembershipSummary[]) ?? [],
    onboardingCompleted:
      ((payload.user as Record<string, unknown>)
        .onboardingCompleted as boolean) ?? false,
    userType:
      ((payload.user as Record<string, unknown>).userType as string | null) ??
      null,
    exp: metaExp,
  };
  const signedMeta = await signMeta(metaPayload, getSecret());

  const response = NextResponse.json({ status: "ok" });
  const atOpts = { ...cookieOptions(), maxAge: accessExpiresIn };
  const rtOpts = { ...cookieOptions(), maxAge: 60 * 60 * 24 * 30 };
  const metaOpts = {
    ...cookieOptions(),
    httpOnly: false,
    maxAge: accessExpiresIn,
  };
  response.cookies.set(COOKIE_ACCESS_TOKEN, payload.accessToken, atOpts);
  response.cookies.set(COOKIE_REFRESH_TOKEN, payload.refreshToken, rtOpts);
  response.cookies.set(COOKIE_SESSION_META, signedMeta, metaOpts);
  return response;
}
