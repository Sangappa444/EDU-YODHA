import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyStudentRequest } from '@/lib/studentAuth';
import { ensureStudentReferralCode } from '@/lib/referrals';
import NotesOrder from '@/lib/models/NotesOrder';

function maskEmail(email: string): string {
  const [local, domain] = (email || '').split('@');
  if (!local || !domain) return 'Student';
  return `${local.slice(0, Math.min(2, local.length))}***@${domain}`;
}

export async function GET(req: NextRequest) {
  const session = await verifyStudentRequest(req);
  if (!session) {
    return NextResponse.json({ success: false, error: 'Sign in required.' }, { status: 401 });
  }

  await connectDB();
  const user = await ensureStudentReferralCode(session.userId);
  if (!user) {
    return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
  }

  const referredOrders = await NotesOrder.find({
    referredByUserId: user._id,
    paymentStatus: 'paid',
  })
    .populate('productId', 'name price')
    .sort({ createdAt: -1 })
    .limit(50)
    .lean();

  const history = referredOrders.map((o) => {
    const prod = o.productId as { name?: string; price?: number } | null;
    return {
      orderId: String(o._id),
      buyerName: o.studentName ? `${o.studentName.split(' ')[0]}***` : 'Student',
      buyerEmailMasked: maskEmail(o.studentEmail),
      productName: prod?.name ?? 'Study Material',
      cashAmountPaid: o.cashAmountPaid ?? o.originalPrice ?? prod?.price ?? 0,
      rewardEarned: o.referralRewardAmount ?? 0,
      createdAt: o.createdAt,
    };
  });

  return NextResponse.json({
    success: true,
    referralCode: user.referralCode || '',
    walletBalance: user.walletBalance ?? 0,
    totalReferralEarned: user.totalReferralEarned ?? 0,
    totalWalletUsed: user.totalWalletUsed ?? 0,
    referralCount: user.referralCount ?? 0,
    referralBlocked: Boolean(user.referralBlocked),
    history,
  });
}
