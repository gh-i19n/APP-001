import { cookies } from 'next/headers';
import { NextResponse } from 'next/server';
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_SESSION_META,
} from '@/lib/session/cookie-names';
import { verifyMeta } from '@/lib/session/session-manager';

function getSecret(): string {
  return process.env.SESSION_SECRET ?? 'dev-secret-change-in-production';
}

export async function GET(): Promise<NextResponse> {
  return await runGET();
}

export async function runGET(): Promise<NextResponse> {
  const cookieStore = await cookies();
  const accessToken = cookieStore.get(COOKIE_ACCESS_TOKEN)?.value;
  const metaCookie = cookieStore.get(COOKIE_SESSION_META)?.value;

  if (!accessToken || !metaCookie) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }

  const meta = await verifyMeta(metaCookie, getSecret());
  if (!meta) {
    return NextResponse.json({ error: 'unauthenticated' }, { status: 401 });
  }

  return NextResponse.json({
    accessToken,
    expiresAt: meta.exp,
    user: {
      id: meta.id,
      fullName: meta.fullName,
      email: meta.email,
      role: meta.role,
      permissions: meta.permissions,
    },
    expires: new Date(meta.exp * 1000).toISOString(),
  });
}
