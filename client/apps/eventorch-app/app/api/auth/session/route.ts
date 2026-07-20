import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from "@/lib/session/cookie-names";
import { signMeta, verifyMeta } from "@/lib/session/session-manager";
import type { SetSessionBody } from "@/lib/session/types";
import { requiredServerEnv } from "@/lib/server-env";
import { runGET } from "../token/route";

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

export async function GET(): Promise<NextResponse> {
  return await runGET();
}

export async function POST(request: Request): Promise<NextResponse> {
  const body = (await request.json()) as SetSessionBody;

  if (
    !body?.tokens?.accessToken ||
    !body?.tokens?.refreshToken ||
    !body?.employee
  ) {
    return NextResponse.json(
      { error: "invalid session body" },
      { status: 400 },
    );
  }

  const accessExpiresIn = 3600; // 1 hour
  const refreshMaxAge = 60 * 60 * 24 * 30; // 30 days

  const metaExp = Math.floor(Date.now() / 1000) + accessExpiresIn;
  const metaPayload = {
    id: body.employee.id,
    fullName: body.employee.fullName,
    email: body.employee.email,
    organizationId: body.organizationId ?? null,
    organizationName: body.organizationName ?? null,
    orgRole: body.orgRole ?? null,
    claims: body.claims ?? [],
    memberships: body.memberships ?? [],
    onboardingCompleted: body.employee.onboardingCompleted ?? false,
    userType: body.employee.userType ?? null,
    exp: metaExp,
  };
  const signedMeta = await signMeta(metaPayload, getSecret());

  const response = NextResponse.json({ status: "ok" });

  const atOpts = { ...cookieOptions(), maxAge: accessExpiresIn };
  const rtOpts = { ...cookieOptions(), maxAge: refreshMaxAge };
  const metaOpts = {
    ...cookieOptions(),
    httpOnly: false,
    maxAge: accessExpiresIn,
  };

  response.cookies.set(COOKIE_ACCESS_TOKEN, body.tokens.accessToken, atOpts);
  response.cookies.set(COOKIE_REFRESH_TOKEN, body.tokens.refreshToken, rtOpts);
  response.cookies.set(COOKIE_SESSION_META, signedMeta, metaOpts);

  return response;
}

export async function PATCH(request: Request): Promise<NextResponse> {
  const cookieStore = await cookies();
  const metaCookie = cookieStore.get(COOKIE_SESSION_META)?.value;

  if (!metaCookie) {
    return NextResponse.json({ error: "no session" }, { status: 401 });
  }

  const secret = getSecret();
  const existing = await verifyMeta(metaCookie, secret);
  if (!existing) {
    return NextResponse.json({ error: "invalid session" }, { status: 401 });
  }

  const patch = (await request.json()) as Partial<{
    onboardingCompleted: boolean;
    userType: string | null;
    fullName: string;
    email: string;
  }>;

  const updated = { ...existing, ...patch };
  const signedMeta = await signMeta(updated, secret);

  const accessExpiresIn = Math.max(
    0,
    existing.exp - Math.floor(Date.now() / 1000),
  );
  const response = NextResponse.json({ status: "ok" });
  response.cookies.set(COOKIE_SESSION_META, signedMeta, {
    ...cookieOptions(),
    httpOnly: false,
    maxAge: accessExpiresIn || 3600,
  });
  return response;
}

export async function DELETE(): Promise<NextResponse> {
  const opts = { ...cookieOptions(), maxAge: 0 };

  const response = NextResponse.json({ status: "ok" });

  response.cookies.set(COOKIE_ACCESS_TOKEN, "", opts);
  response.cookies.set(COOKIE_REFRESH_TOKEN, "", opts);
  response.cookies.set(COOKIE_SESSION_META, "", { ...opts, httpOnly: false });

  return response;
}
