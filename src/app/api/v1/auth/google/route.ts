import { NextResponse } from 'next/server';
import crypto from 'crypto';
import { cookies } from 'next/headers';

export async function GET(req: Request) {
  const clientId = process.env.GOOGLE_CLIENT_ID;
  const { origin } = new URL(req.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || origin;

  if (!clientId) {
    return NextResponse.redirect(
      `${appUrl}/login?error=Google+OAuth+is+not+configured+yet.+Add+GOOGLE_CLIENT_ID+in+.env.local`
    );
  }

  const state = crypto.randomBytes(24).toString('hex');
  const cookieStore = await cookies();
  cookieStore.set('dh_oauth_state', state, {
    httpOnly: true,
    secure: process.env.NODE_ENV === 'production',
    sameSite: 'lax',
    path: '/',
    maxAge: 600,
  });

  const redirectUri = `${appUrl}/api/v1/auth/google/callback`;
  const params = new URLSearchParams({
    client_id: clientId,
    redirect_uri: redirectUri,
    response_type: 'code',
    scope: 'openid email profile',
    state,
    prompt: 'select_account',
  });

  return NextResponse.redirect(
    `https://accounts.google.com/o/oauth2/v2/auth?${params.toString()}`
  );
}

