import { runGET } from "@/app/api/auth/token/route";
import { requiredServerEnv } from "@eventorch/config/server-environment";
import { NextResponse } from "next/server";

const BACKEND_URL = requiredServerEnv(
  "BACKEND_API_URL",
  process.env.BACKEND_API_URL,
);

/** Proxy an authenticated event stream without putting its bearer token in a URL. */
export async function proxyEventStream(
  request: Request,
  backendPath: string,
): Promise<Response> {
  const origin = new URL(request.url).origin;
  const fetchSite = request.headers.get("sec-fetch-site");
  const requestOrigin = request.headers.get("origin");
  const referer = request.headers.get("referer");
  let refererOrigin: string | null = null;
  try {
    refererOrigin = referer ? new URL(referer).origin : null;
  } catch {
    return NextResponse.json(
      { message: "Open Eventorch to connect." },
      { status: 403 },
    );
  }

  const hasSameOriginProof =
    fetchSite === "same-origin" ||
    requestOrigin === origin ||
    refererOrigin === origin;
  if (
    !hasSameOriginProof ||
    (fetchSite && fetchSite !== "same-origin") ||
    (requestOrigin && requestOrigin !== origin) ||
    (referer && refererOrigin !== origin)
  ) {
    return NextResponse.json(
      { message: "Open Eventorch to connect." },
      { status: 403 },
    );
  }

  const session = await runGET();
  if (!session.ok) {
    return new Response(session.body, {
      status: session.status,
      headers: session.headers,
    });
  }

  let sessionData: { accessToken?: string };
  try {
    sessionData = (await session.json()) as { accessToken?: string };
  } catch {
    return NextResponse.json(
      { message: "Your session could not be checked." },
      { status: 502 },
    );
  }
  if (!sessionData.accessToken) {
    return NextResponse.json(
      { message: "Sign in to connect." },
      { status: 401 },
    );
  }

  try {
    const upstream = await fetch(new URL(backendPath, BACKEND_URL), {
      method: "GET",
      headers: {
        Accept: "text/event-stream",
        Authorization: `Bearer ${sessionData.accessToken}`,
      },
      cache: "no-store",
      signal: request.signal,
    });
    const headers = new Headers({
      "Cache-Control": "no-cache, no-transform",
      "X-Accel-Buffering": "no",
    });
    const contentType = upstream.headers.get("content-type");
    if (contentType) headers.set("Content-Type", contentType);
    for (const cookie of session.headers.getSetCookie()) {
      headers.append("Set-Cookie", cookie);
    }

    return new Response(upstream.body, {
      status: upstream.status,
      headers,
    });
  } catch {
    const response = NextResponse.json(
      { message: "Live updates are temporarily unavailable." },
      { status: 503 },
    );
    for (const cookie of session.headers.getSetCookie()) {
      response.headers.append("Set-Cookie", cookie);
    }
    return response;
  }
}
