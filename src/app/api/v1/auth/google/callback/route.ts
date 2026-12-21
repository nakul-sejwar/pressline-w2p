import { NextResponse } from 'next/server';
import crypto from 'crypto';
import bcrypt from 'bcryptjs';
import { cookies } from 'next/headers';
import { queryOne } from '@/lib/db';
import { setSessionCookie } from '@/lib/auth';
import { UserRole } from '@/types';

export async function GET(req: Request) {
  const url = new URL(req.url);
  const appUrl = process.env.NEXT_PUBLIC_APP_URL || url.origin;
  const code = url.searchParams.get('code');
  const state = url.searchParams.get('state');
  const oauthError = url.searchParams.get('error');

  if (oauthError || !code) {
    return NextResponse.redirect(
      `${appUrl}/login?error=Google+sign-in+was+cancelled+or+failed.`
    );
  }

  const cookieStore = await cookies();
  const expectedState = cookieStore.get('dh_oauth_state')?.value;
  cookieStore.delete('dh_oauth_state');

  if (!expectedState || expectedState !== state) {
    return NextResponse.redirect(
      `${appUrl}/login?error=Invalid+OAuth+state.+Please+try+again.`
    );
  }

  const clientId = process.env.GOOGLE_CLIENT_ID;
  const clientSecret = process.env.GOOGLE_CLIENT_SECRET;
  if (!clientId || !clientSecret) {
    return NextResponse.redirect(
      `${appUrl}/login?error=Missing+GOOGLE_CLIENT_ID+or+GOOGLE_CLIENT_SECRET.`
    );
  }

  try {
    const redirectUri = `${appUrl}/api/v1/auth/google/callback`;
    const tokenRes = await fetch('https://oauth2.googleapis.com/token', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        code,
        client_id: clientId,
        client_secret: clientSecret,
        redirect_uri: redirectUri,
        grant_type: 'authorization_code',
      }),
    });

    const tokenData = await tokenRes.json();
    if (!tokenRes.ok || !tokenData.access_token) {
      return NextResponse.redirect(
        `${appUrl}/login?error=Failed+to+verify+Google+token.`
      );
    }

    const profileRes = await fetch(
      'https://www.googleapis.com/oauth2/v2/userinfo',
      {
        headers: { Authorization: `Bearer ${tokenData.access_token}` },
      }
    );
    const profile = await profileRes.json();

    if (!profile.email) {
      return NextResponse.redirect(
        `${appUrl}/login?error=Google+account+did+not+provide+an+email.`
      );
    }

    // Find existing user or auto-register as customer (Google Sign-Up + Sign-In)
    let user = await queryOne<{
      id: string;
      email: string;
      full_name: string;
      role: UserRole;
      organization_id: string | null;
      is_active: boolean;
    }>(
      'SELECT id, email, full_name, role, organization_id, is_active FROM users WHERE LOWER(email) = LOWER($1)',
      [profile.email]
    );

    if (!user) {
      const randomPassHash = await bcrypt.hash(
        crypto.randomBytes(32).toString('hex'),
        10
      );
      user = await queryOne<{
        id: string;
        email: string;
        full_name: string;
        role: UserRole;
        organization_id: string | null;
        is_active: boolean;
      }>(
        `INSERT INTO users (email, password_hash, full_name, role)
         VALUES (LOWER($1), $2, $3, 'customer')
         RETURNING id, email, full_name, role, organization_id, is_active`,
        [profile.email, randomPassHash, profile.name || profile.email.split('@')[0]]
      );
    }

    if (!user || !user.is_active) {
      return NextResponse.redirect(
        `${appUrl}/login?error=Account+is+disabled.`
      );
    }

    await setSessionCookie({
      id: user.id,
      email: user.email,
      full_name: user.full_name,
      role: user.role,
      organization_id: user.organization_id,
    });

    return NextResponse.redirect(
      user.role === 'admin' ? `${appUrl}/admin` : `${appUrl}/dashboard`
    );
  } catch (err) {
    console.error('Google OAuth callback error:', err);
    return NextResponse.redirect(
      `${appUrl}/login?error=Google+authentication+failed.`
    );
  }
}

