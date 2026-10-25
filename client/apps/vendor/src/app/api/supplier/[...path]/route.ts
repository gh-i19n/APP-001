import { supplierRequest } from "@/infrastructure/http/supplier-server";
import { NextResponse } from "next/server";

type Context = { params: Promise<{ path: string[] }> };

function allowedPath(parts: string[]) {
  if (parts.length === 1 && (parts[0] === "me" || parts[0] === "requests"))
    return true;
  if (parts.length === 2 && parts[0] === "requests" && parts[1] === "claim")
    return true;
  if (parts[0] !== "requests" || parts.length < 2 || parts.length > 3)
    return false;
  if (!/^[0-9a-f-]{36}$/i.test(parts[1] ?? "")) return false;
  return parts.length === 2 || ["proposal", "decline"].includes(parts[2] ?? "");
}

async function proxy(request: Request, context: Context) {
  const origin = request.headers.get("origin");
  if (
    request.method !== "GET" &&
    origin &&
    origin !== new URL(request.url).origin
  ) {
    return NextResponse.json(
      { message: "Invalid request origin." },
      { status: 403 },
    );
  }
  const { path } = await context.params;
  if (!allowedPath(path))
    return NextResponse.json({ message: "Not found." }, { status: 404 });
  const body = request.method === "GET" ? undefined : await request.text();
  return supplierRequest(path.join("/"), request.method, body);
}

export const GET = proxy;
export const POST = proxy;
export const PUT = proxy;
