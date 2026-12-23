import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import StudentUser from '@/lib/models/StudentUser';
import NotesOrder from '@/lib/models/NotesOrder';

export async function GET(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();

  const [referrers, referralOrders, totalsAgg] = await Promise.all([
    StudentUser.find({
      $or: [
        { totalReferralEarned: { $gt: 0 } },
        { walletBalance: { $gt: 0 } },
        { totalWalletUsed: { $gt: 0 } },
        { referralCount: { $gt: 0 } },
        { referralBlocked: true },
      ],
    })
      .select('name email referralCode walletBalance totalReferralEarned totalWalletUsed referralCount referralBlocked createdAt')
      .sort({ totalReferralEarned: -1, walletBalance: -1 })
      .limit(100)
      .lean(),
    NotesOrder.find({
      referredByUserId: { $ne: null },
      paymentStatus: 'paid',
    })
      .populate('productId', 'name price')
      .populate('referredByUserId', 'name email referralCode')
      .sort({ createdAt: -1 })
      .limit(100)
      .lean(),
    StudentUser.aggregate<{
      totalWalletBalance: number;
      totalEarned: number;
      totalUsed: number;
      totalReferrals: number;
    }>([
      {
        $group: {
          _id: null,
          totalWalletBalance: { $sum: '$walletBalance' },
          totalEarned: { $sum: '$totalReferralEarned' },
          totalUsed: { $sum: '$totalWalletUsed' },
          totalReferrals: { $sum: '$referralCount' },
        },
      },
    ]),
  ]);

  const summary = totalsAgg[0] ?? {
    totalWalletBalance: 0,
    totalEarned: 0,
    totalUsed: 0,
    totalReferrals: 0,
  };

  const formattedOrders = referralOrders.map((o) => {
    const prod = o.productId as { name?: string; price?: number } | null;
    const refUser = o.referredByUserId as { name?: string; email?: string; referralCode?: string } | null;
    return {
      orderId: String(o._id),
      buyerName: o.studentName,
      buyerEmail: o.studentEmail,
      productName: prod?.name ?? 'Study Material',
      originalPrice: o.originalPrice ?? prod?.price ?? 0,
      walletAmountUsed: o.walletAmountUsed ?? 0,
      cashAmountPaid: o.cashAmountPaid ?? prod?.price ?? 0,
      referralRewardAmount: o.referralRewardAmount ?? 0,
      referralCode: o.referralCode || refUser?.referralCode || '',
      referrerName: refUser?.name ?? '—',
      referrerEmail: refUser?.email ?? '—',
      createdAt: o.createdAt,
    };
  });

  return NextResponse.json({
    success: true,
    summary,
    referrers,
    referralOrders: formattedOrders,
  });
}

export async function PATCH(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();

  const body = (await req.json()) as { userId?: string; referralBlocked?: boolean };
  if (!body.userId) {
    return NextResponse.json({ success: false, error: 'userId is required.' }, { status: 400 });
  }

  const updated = await StudentUser.findByIdAndUpdate(
    body.userId,
    { $set: { referralBlocked: Boolean(body.referralBlocked) } },
    { new: true }
  ).select('name email referralCode referralBlocked');

  if (!updated) {
    return NextResponse.json({ success: false, error: 'User not found.' }, { status: 404 });
  }

  return NextResponse.json({ success: true, user: updated });
}
