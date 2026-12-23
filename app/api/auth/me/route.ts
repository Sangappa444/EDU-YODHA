import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyStudentRequest } from '@/lib/studentAuth';
import { ensureStudentReferralCode } from '@/lib/referrals';

export async function GET(req: NextRequest) {
  const session = await verifyStudentRequest(req);
  if (!session) {
    return NextResponse.json({ authenticated: false, user: null });
  }

  try {
    await connectDB();
    const user = await ensureStudentReferralCode(session.userId);
    if (!user) {
      return NextResponse.json({
        authenticated: true,
        user: {
          id: session.userId,
          name: session.name,
          email: session.email,
          picture: session.picture,
          referralCode: '',
          walletBalance: 0,
          totalReferralEarned: 0,
          totalWalletUsed: 0,
          referralCount: 0,
        },
      });
    }

    return NextResponse.json({
      authenticated: true,
      user: {
        id: String(user._id),
        name: user.name,
        email: user.email,
        picture: user.picture || session.picture,
        referralCode: user.referralCode || '',
        walletBalance: user.walletBalance ?? 0,
        totalReferralEarned: user.totalReferralEarned ?? 0,
        totalWalletUsed: user.totalWalletUsed ?? 0,
        referralCount: user.referralCount ?? 0,
      },
    });
  } catch (err) {
    console.error('[api/auth/me]', err);
    return NextResponse.json({
      authenticated: true,
      user: {
        id: session.userId,
        name: session.name,
        email: session.email,
        picture: session.picture,
        referralCode: '',
        walletBalance: 0,
        totalReferralEarned: 0,
        totalWalletUsed: 0,
        referralCount: 0,
      },
    });
  }
}
