import { runGET as sessionToken } from "@/app/api/auth/token/route";
import { requiredServerEnv } from "@eventorch/config/server-environment";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";

const CAPABILITY_COOKIE = "__evt_brief_guest";
const backend = requiredServerEnv(
  "BACKEND_API_URL",
  process.env.BACKEND_API_URL,
);
const UUID = "[0-9a-fA-F-]{36}";
const draftPath = new RegExp(
  `^drafts(?:/${UUID}(?:/export|/generations(?:/${UUID}/(?:cancel|dismiss))?)?)?$`,
);
const importPath = new RegExp(`^imports(?:/${UUID})?$`);
type Context = { params: Promise<{ path: string[] }> };

async function boundedBody(request: Request): Promise<string | undefined> {
  if (request.method === "GET" || request.method === "DELETE" || !request.body)
    return undefined;
  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let length = 0;
  while (true) {
    const result = await reader.read();
    if (result.done) break;
    length += result.value.length;
    if (length > 400_000) {
      await reader.cancel();
      throw new Error("Request too large");
    }
    chunks.push(result.value);
  }
  const body = new Uint8Array(length);
  let offset = 0;
  for (const chunk of chunks) {
    body.set(chunk, offset);
    offset += chunk.length;
  }
  return new TextDecoder().decode(body);
}

/** Same-origin guest boundary. Capabilities are never returned to browser JavaScript. */
async function proxy(request: Request, context: Context): Promise<Response> {
  const { path } = await context.params;
  const route = path.join("/");
  const url = new URL(request.url);
  if (request.headers.get("sec-fetch-site") === "cross-site")
    return NextResponse.json(
      { message: "Open this brief from Eventorch." },
      { status: 403 },
    );
  if (
    request.method !== "GET" &&
    request.headers.get("origin") !== url.origin
  ) {
    return NextResponse.json(
      { message: "This request must come from Eventorch." },
      { status: 403 },
    );
  }
  const cookieStore = await cookies();
  const capability = cookieStore.get(CAPABILITY_COOKIE)?.value;
  if (route === "session" && request.method === "POST") {
    if (capability)
      return NextResponse.json(
        { ready: true },
        { headers: { "Cache-Control": "no-store" } },
      );
    try {
      const result = await fetch(
        `${backend}/api/v1/public/brief-drafts/session`,
        {
          method: "POST",
          cache: "no-store",
          signal: AbortSignal.timeout(15_000),
        },
      );
      if (!result.ok)
        return new Response(await result.text(), {
          status: result.status,
          headers: {
            "Content-Type": "application/json",
            "Cache-Control": "no-store",
          },
        });
      const data = (await result.json()) as { capability?: string };
      if (!data.capability) throw new Error("No guest session was returned");
      const response = NextResponse.json(
        { ready: true },
        { headers: { "Cache-Control": "no-store" } },
      );
      response.cookies.set(CAPABILITY_COOKIE, data.capability, {
        httpOnly: true,
        secure: process.env.NODE_ENV === "production",
        sameSite: "lax",
        path: "/api/brief-builder",
        maxAge: 60 * 60 * 24 * 7,
      });
      return response;
    } catch {
      return NextResponse.json(
        {
          message:
            "We couldn't establish a draft session. Your description has not been saved yet.",
        },
        { status: 503 },
      );
    }
  }
  if (!draftPath.test(route) && !importPath.test(route))
    return NextResponse.json(
      { message: "Unknown brief operation." },
      { status: 404 },
    );
  const isImport = importPath.test(route);
  const headers = new Headers({
    "X-Brief-Capability": capability ?? "",
    "Content-Type": "application/json",
  });
  let authentication: NextResponse | null = null;
  if (isImport) {
    authentication = await sessionToken();
    if (!authentication.ok) return authentication;
    const data = (await authentication.json()) as { accessToken?: string };
    if (!data.accessToken)
      return NextResponse.json(
        { message: "Sign in to create an event." },
        { status: 401 },
      );
    headers.set("Authorization", `Bearer ${data.accessToken}`);
  } else if (!capability) {
    return NextResponse.json(
      {
        message:
          "This brief is not available in this browser. Start a new brief or use an exported copy.",
        code: "NOT_FOUND",
      },
      { status: 404 },
    );
  }
  const key = request.headers.get("idempotency-key");
  if (key) headers.set("Idempotency-Key", key);
  let body: string | undefined;
  try {
    body = await boundedBody(request);
  } catch {
    return NextResponse.json(
      { message: "The brief request is too large." },
      { status: 413 },
    );
  }
  const suffix = isImport
    ? route.replace(/^imports/, "/api/v1/brief-draft-imports")
    : route.replace(/^drafts/, "/api/v1/public/brief-drafts");
  try {
    const result = await fetch(`${backend}${suffix}${url.search}`, {
      method: request.method,
      headers,
      body,
      cache: "no-store",
      signal: AbortSignal.timeout(30_000),
    });
    const responseHeaders = new Headers({
      "Cache-Control": "no-store",
      "Referrer-Policy": "no-referrer",
      "X-Content-Type-Options": "nosniff",
    });
    for (const name of ["content-type", "content-disposition"]) {
      const value = result.headers.get(name);
      if (value) responseHeaders.set(name, value);
    }
    if (authentication)
      for (const value of authentication.headers.getSetCookie())
        responseHeaders.append("Set-Cookie", value);
    // An expired/deleted individual draft must not revoke access to other drafts.
    const sessionExpired =
      !isImport &&
      result.status === 410 &&
      (
        (await result
          .clone()
          .json()
          .catch(() => ({}))) as { code?: string }
      ).code === "SESSION_EXPIRED";
    const response = new NextResponse(result.body, {
      status: result.status,
      headers: responseHeaders,
    });
    if (sessionExpired)
      response.cookies.set(CAPABILITY_COOKIE, "", {
        httpOnly: true,
        path: "/api/brief-builder",
        maxAge: 0,
      });
    return response;
  } catch {
    return NextResponse.json(
      {
        message: isImport
          ? "We couldn't confirm event creation. Check its status before trying again."
          : "We couldn't reach the brief service. Your saved revision is unchanged.",
      },
      { status: 503 },
    );
  }
}

export const GET = proxy;
export const POST = proxy;
export const PATCH = proxy;
export const DELETE = proxy;
