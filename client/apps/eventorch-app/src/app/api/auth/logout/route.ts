import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from "@/infrastructure/session/cookie-names";
import { requiredServerEnv } from "@eventorch/config/server-environment";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const BACKEND_URL = requiredServerEnv(
  "BACKEND_API_URL",
  process.env.BACKEND_API_URL,
);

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

export async function POST(request: Request): Promise<NextResponse> {
  const origin = request.headers.get("origin");
  if (origin && origin !== new URL(request.url).origin) {
    return NextResponse.json({ error: "invalid origin" }, { status: 403 });
  }
  const cookieStore = await cookies();
  const refreshToken = cookieStore.get(COOKIE_REFRESH_TOKEN)?.value;

  if (refreshToken) {
    try {
      await fetch(`${BACKEND_URL}/api/v1/authentication/logout`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      });
    } catch {
      // Best-effort logout — clear cookies regardless
    }
  }

  const response = NextResponse.json({ status: "ok" });
  const clearOpts = { ...cookieOptions(), maxAge: 0 };

  response.cookies.set(COOKIE_ACCESS_TOKEN, "", clearOpts);
  response.cookies.set(COOKIE_REFRESH_TOKEN, "", clearOpts);
  response.cookies.set(COOKIE_SESSION_META, "", {
    ...clearOpts,
    httpOnly: false,
  });

  return response;
}
