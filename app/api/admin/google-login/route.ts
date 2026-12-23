import { NextRequest, NextResponse } from 'next/server';
import { SignJWT } from 'jose';
import { verifyGoogleIdToken } from '@/lib/googleAuth';

const JWT_SECRET = new TextEncoder().encode(
  process.env.JWT_SECRET || 'eduyodha-fallback-secret'
);

function getAuthorizedAdminEmails(): Set<string> {
  const raw =
    process.env.ADMIN_GOOGLE_EMAILS ||
    'sangappaa92@gmail.com,eduyodha1@gmail.com';
  return new Set(
    raw
      .split(',')
      .map((e) => e.trim().toLowerCase())
      .filter(Boolean)
  );
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { credential?: string };
    const credential = (body.credential || '').trim();

    if (!credential) {
      return NextResponse.json(
        { success: false, error: 'Missing Google sign-in token.' },
        { status: 400 }
      );
    }

    const profile = await verifyGoogleIdToken(credential);
    const allowedAdmins = getAuthorizedAdminEmails();

    if (!allowedAdmins.has(profile.email)) {
      return NextResponse.json(
        {
          success: false,
          error: `Access denied for ${profile.email}. Please use an authorized EDU YODHA admin Google account.`,
        },
        { status: 403 }
      );
    }

    const token = await new SignJWT({
      role: 'admin',
      username: profile.email,
      name: profile.name,
    })
      .setProtectedHeader({ alg: 'HS256' })
      .setExpirationTime('8h')
      .setIssuedAt()
      .sign(JWT_SECRET);

    const res = NextResponse.json({
      success: true,
      admin: { email: profile.email, name: profile.name },
    });
    res.cookies.set('admin_token', token, {
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      maxAge: 60 * 60 * 8,
      path: '/',
    });
    return res;
  } catch (err) {
    console.error('[admin/google-login]', err);
    return NextResponse.json(
      { success: false, error: 'Google sign-in verification failed.' },
      { status: 401 }
    );
  }
}
