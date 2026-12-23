import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyGoogleIdToken } from '@/lib/googleAuth';
import StudentUser from '@/lib/models/StudentUser';
import { attachStudentCookie, signStudentToken } from '@/lib/studentAuth';
import { ensureStudentReferralCode } from '@/lib/referrals';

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

    await connectDB();

    let user = await StudentUser.findOne({
      $or: [{ googleId: profile.googleId }, { email: profile.email }],
    });

    if (user) {
      let dirty = false;
      if (!user.googleId) {
        user.googleId = profile.googleId;
        dirty = true;
      }
      if (profile.picture && user.picture !== profile.picture) {
        user.picture = profile.picture;
        dirty = true;
      }
      if (!user.name && profile.name) {
        user.name = profile.name;
        dirty = true;
      }
      if (dirty) {
        await user.save();
      }
    } else {
      user = await StudentUser.create({
        googleId: profile.googleId,
        name: profile.name,
        email: profile.email,
        picture: profile.picture,
        passwordHash: null,
        role: 'student',
      });
    }

    const ensuredUser = (await ensureStudentReferralCode(user._id)) ?? user;

    const sessionUser = {
      userId: String(ensuredUser._id),
      email: ensuredUser.email,
      name: ensuredUser.name,
      picture: ensuredUser.picture || '',
      role: 'student' as const,
    };

    const token = await signStudentToken(sessionUser);
    const res = NextResponse.json({
      success: true,
      user: {
        id: sessionUser.userId,
        name: sessionUser.name,
        email: sessionUser.email,
        picture: sessionUser.picture,
        referralCode: ensuredUser.referralCode || '',
        walletBalance: ensuredUser.walletBalance ?? 0,
      },
    });
    attachStudentCookie(res, token);
    return res;
  } catch (err) {
    console.error('[api/auth/google]', err);
    return NextResponse.json(
      { success: false, error: 'Google sign-in verification failed. Please try again.' },
      { status: 401 }
    );
  }
}
