import { requiredServerEnv } from "@eventorch/config/server-environment";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const accessCookie = "eventorch_supplier_access";
const refreshCookie = "eventorch_supplier_refresh";

export const backendUrl = requiredServerEnv(
  "BACKEND_API_URL",
  process.env.BACKEND_API_URL ??
    process.env.NEXT_PUBLIC_API_URL ??
    "http://localhost:8080",
);

const cookieOptions = {
  httpOnly: true,
  secure: process.env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};

export interface AuthPayload {
  accessToken: string;
  refreshToken: string;
  expiresIn: number;
  user: {
    id: string;
    email: string;
    firstName: string;
    lastName: string;
    userType: string | null;
  };
  activeOrganization: { id: string; name: string };
}

export interface ApiEnvelope<T> {
  status: "success" | "error";
  message?: string;
  data?: T;
}

export function setSessionCookies(response: NextResponse, auth: AuthPayload) {
  response.cookies.set(accessCookie, auth.accessToken, {
    ...cookieOptions,
    maxAge: Math.max(60, auth.expiresIn),
  });
  response.cookies.set(refreshCookie, auth.refreshToken, {
    ...cookieOptions,
    maxAge: 60 * 60 * 24 * 30,
  });
}

export function clearSessionCookies(response: NextResponse) {
  response.cookies.set(accessCookie, "", { ...cookieOptions, maxAge: 0 });
  response.cookies.set(refreshCookie, "", { ...cookieOptions, maxAge: 0 });
}

export async function supplierRequest(
  path: string,
  method = "GET",
  body?: string,
) {
  const cookieStore = await cookies();
  let accessToken = cookieStore.get(accessCookie)?.value;
  let replacement: AuthPayload | null = null;
  const refreshToken = cookieStore.get(refreshCookie)?.value;

  if (!accessToken && refreshToken) {
    const refreshResponse = await fetch(
      `${backendUrl}/api/v1/authentication/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      },
    );
    const refreshData =
      (await refreshResponse.json()) as ApiEnvelope<AuthPayload>;
    if (refreshResponse.ok && refreshData.data?.user.userType === "SUPPLIER") {
      replacement = refreshData.data;
      accessToken = replacement.accessToken;
    }
  }

  if (!accessToken) {
    return NextResponse.json(
      { message: "Sign in to your supplier account." },
      { status: 401 },
    );
  }

  const send = (token: string) =>
    fetch(`${backendUrl}/api/v1/supplier-network/${path}`, {
      method,
      headers: {
        Authorization: `Bearer ${token}`,
        ...(body === undefined ? {} : { "Content-Type": "application/json" }),
      },
      body,
      cache: "no-store",
    });
  let upstream = await send(accessToken);
  if (upstream.status === 401 && refreshToken && !replacement) {
    const refreshResponse = await fetch(
      `${backendUrl}/api/v1/authentication/refresh`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ refreshToken }),
        cache: "no-store",
      },
    );
    const refreshData =
      (await refreshResponse.json()) as ApiEnvelope<AuthPayload>;
    if (refreshResponse.ok && refreshData.data?.user.userType === "SUPPLIER") {
      replacement = refreshData.data;
      upstream = await send(replacement.accessToken);
    }
  }

  const response = new NextResponse(await upstream.text(), {
    status: upstream.status,
    headers: { "Content-Type": "application/json" },
  });
  if (replacement) setSessionCookies(response, replacement);
  if (upstream.status === 401) clearSessionCookies(response);
  return response;
}
