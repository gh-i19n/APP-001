import { runRefresh } from "@/app/api/auth/refresh/route";
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from "@/infrastructure/session/cookie-names";
import { verifyMeta } from "@/infrastructure/session/session-manager";
import { requiredServerEnv } from "@eventorch/config/server-environment";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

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

function unauthenticatedResponse(): NextResponse {
  const response = NextResponse.json(
    { error: "unauthenticated" },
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

export async function GET(): Promise<NextResponse> {
  return await runGET();
}

export async function runGET(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(COOKIE_ACCESS_TOKEN)?.value;
  const metaCookie = cookieStore.get(COOKIE_SESSION_META)?.value;
  const refreshToken = cookieStore.get(COOKIE_REFRESH_TOKEN)?.value;

  /*
   * The access token and meta cookies carry a max-age equal to the token's TTL,
   * so the browser drops them the moment it expires — while the refresh token
   * cookie lives for 30 days. A missing access token therefore means "expired",
   * NOT "logged out", and the correct response is to spend the refresh token.
   *
   * Without this the route returned 401 and cleared the refresh cookie on the
   * way out, so reloading the page any time after the access token expired
   * destroyed a still-valid session and bounced the planner to /login.
   */
  if ((!accessToken || !metaCookie) && refreshToken) {
    return await runRefresh();
  }

  if (!accessToken || !metaCookie) {
    return unauthenticatedResponse();
  }

  const meta = await verifyMeta(metaCookie, getSecret());
  if (!meta) {
    // A meta cookie we cannot verify is corrupt or signed with an old secret;
    // the refresh token is still the authority on whether the session lives.
    return refreshToken ? await runRefresh() : unauthenticatedResponse();
  }

  return NextResponse.json({
    accessToken,
    expiresAt: meta.exp,
    user: {
      id: meta.id,
      employee: {
        id: meta.id,
        fullName: meta.fullName,
        email: meta.email,
      },
      organizationId: meta.organizationId ?? null,
      organizationName: meta.organizationName ?? null,
      orgRole: meta.orgRole ?? null,
      claims: meta.claims ?? [],
      memberships: meta.memberships ?? [],
      onboardingCompleted: meta.onboardingCompleted ?? false,
      userType: meta.userType ?? null,
    },
    expires: new Date(meta.exp * 1000).toISOString(),
  });
}
