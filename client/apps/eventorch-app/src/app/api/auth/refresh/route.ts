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

export async function POST(): Promise<NextResponse> {
  return await runRefresh();
}

/**
 * Exchanges the stored refresh token for a fresh access token and rotates the
 * cookies, returning the same payload shape as GET /api/auth/token.
 *
 * Exported so the token route can attempt a silent refresh when the access
 * token cookie has expired, instead of treating that as "logged out". The
 * access cookie's max-age matches the token TTL, so the browser drops it every
 * hour — without this, a page reload after that point destroyed a perfectly
 * valid session.
 */
export async function runRefresh(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(COOKIE_REFRESH_TOKEN)?.value;

  if (!refreshToken) {
    return NextResponse.json({ error: "no refresh token" }, { status: 401 });
  }

  try {
    const backendRes = await fetch(
      `${BACKEND_URL}/api/v1/authentication/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      },
    );

    if (!backendRes.ok) {
      const response = NextResponse.json(
        { error: "refresh failed" },
        { status: 401 },
      );
      const clearOpts = { ...cookieOptions(), maxAge: 0 };
      response.cookies.set(COOKIE_ACCESS_TOKEN, "", clearOpts);
      response.cookies.set(COOKIE_REFRESH_TOKEN, "", clearOpts);
      response.cookies.set(COOKIE_SESSION_META, "", {
        ...clearOpts,
        httpOnly: false,
      });
      return response;
    }

    const json = await backendRes.json();
    const payload = json.data;
    if (!payload?.accessToken || !payload?.refreshToken || !payload?.user) {
      return NextResponse.json(
        { error: "invalid refresh response" },
        { status: 502 },
      );
    }

    const accessExpiresIn = payload.expiresIn as number;
    const accessMaxAge = accessExpiresIn;
    const refreshMaxAge = 60 * 60 * 24 * 30; // 30 days

    const metaExp = Math.floor(Date.now() / 1000) + accessExpiresIn;
    // Org role and claims come from the backend's refresh payload for the
    // pinned org — never fabricated here. (This route previously hardcoded
    // admin + ["*"], silently escalating every refreshed session.)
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
      exp: metaExp,
      onboardingCompleted:
        ((payload.user as Record<string, unknown>)
          .onboardingCompleted as boolean) ?? false,
      userType:
        ((payload.user as Record<string, unknown>).userType as string | null) ??
        null,
    };
    const signedMeta = await signMeta(metaPayload, getSecret());

    const response = NextResponse.json({
      accessToken: payload.accessToken,
      expiresAt: metaExp,
      user: {
        id: metaPayload.id,
        employee: {
          id: metaPayload.id,
          fullName: metaPayload.fullName,
          email: metaPayload.email,
        },
        organizationId: metaPayload.organizationId,
        organizationName: metaPayload.organizationName,
        orgRole: metaPayload.orgRole,
        claims: metaPayload.claims,
        memberships: metaPayload.memberships,
      },
      expires: new Date(metaExp * 1000).toISOString(),
    });

    const atOpts = { ...cookieOptions(), maxAge: accessMaxAge };
    const rtOpts = { ...cookieOptions(), maxAge: refreshMaxAge };
    const metaOpts = {
      ...cookieOptions(),
      httpOnly: false,
      maxAge: accessMaxAge,
    };

    response.cookies.set(COOKIE_ACCESS_TOKEN, payload.accessToken, atOpts);
    response.cookies.set(COOKIE_REFRESH_TOKEN, payload.refreshToken, rtOpts);
    response.cookies.set(COOKIE_SESSION_META, signedMeta, metaOpts);

    return response;
  } catch {
    return NextResponse.json({ error: "refresh failed" }, { status: 502 });
  }
}
