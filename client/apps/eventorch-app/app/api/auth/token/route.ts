import { cookies } from 'next/headers'
import { NextResponse } from 'next/server'
import {
  COOKIE_ACCESS_TOKEN,
  COOKIE_REFRESH_TOKEN,
  COOKIE_SESSION_META,
} from '@/lib/session/cookie-names'
import { verifyMeta } from '@/lib/session/session-manager'
import { requiredServerEnv } from '@/lib/server-env'

function getSecret(): string {
  return requiredServerEnv('SESSION_SECRET', process.env.SESSION_SECRET)
}

function cookieOptions(): {
  httpOnly: boolean
  secure: boolean
  sameSite: 'lax'
  path: string
} {
  return {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
  }
}

function unauthenticatedResponse(): NextResponse {
  const response = NextResponse.json(
    { error: 'unauthenticated' },
    { status: 401 },
  )
  const clearOpts = { ...cookieOptions(), maxAge: 0 }
  response.cookies.set(COOKIE_ACCESS_TOKEN, '', clearOpts)
  response.cookies.set(COOKIE_REFRESH_TOKEN, '', clearOpts)
  response.cookies.set(COOKIE_SESSION_META, '', {
    ...clearOpts,
    httpOnly: false,
  })
  return response
}

export async function GET(): Promise<NextResponse> {
  return await runGET()
}

export async function runGET(): Promise<NextResponse> {
  const cookieStore = await cookies()
  const accessToken = cookieStore.get(COOKIE_ACCESS_TOKEN)?.value
  const metaCookie = cookieStore.get(COOKIE_SESSION_META)?.value

  if (!accessToken || !metaCookie) {
    return unauthenticatedResponse()
  }

  const meta = await verifyMeta(metaCookie, getSecret())
  if (!meta) {
    return unauthenticatedResponse()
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
  })
}
