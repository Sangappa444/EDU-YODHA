import mongoose from 'mongoose';
import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { connectDB } from '@/lib/db';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import NotesOrder, { INotesOrder } from '@/lib/models/NotesOrder';
import StudentUser from '@/lib/models/StudentUser';
import { checkEmail } from '@/lib/emailValidation';
import { verifyStudentRequest } from '@/lib/studentAuth';
import { computeWalletDiscount, resolveValidReferrer } from '@/lib/referrals';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';
import { reconcilePendingOrderWithRazorpay } from '@/lib/razorpayReconcile';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = (await req.json()) as {
      productId: string;
      studentName: string;
      studentEmail: string;
      googleEmail: string;
      mobileNumber?: string;
      referralCode?: string;
      useWallet?: boolean;
    };

    const {
      productId,
      studentName,
      studentEmail,
      googleEmail,
      mobileNumber,
      referralCode,
      useWallet,
    } = body;

    if (!productId || !studentName?.trim() || !studentEmail?.trim() || !googleEmail?.trim()) {
      return NextResponse.json(
        { success: false, error: 'All required fields must be filled.' },
        { status: 400 }
      );
    }

    const studentEmailCheck = checkEmail(studentEmail ?? '', { requireGoogle: false });
    if (!studentEmailCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          error: studentEmailCheck.error ?? 'Invalid email address.',
          field: 'studentEmail',
          suggestion: studentEmailCheck.suggestion,
        },
        { status: 400 }
      );
    }

    const googleEmailCheck = checkEmail(googleEmail ?? '', { requireGoogle: true });
    if (!googleEmailCheck.valid) {
      return NextResponse.json(
        {
          success: false,
          error: googleEmailCheck.error ?? 'Invalid Google email address.',
          field: 'googleEmail',
          suggestion: googleEmailCheck.suggestion,
        },
        { status: 400 }
      );
    }

    const product = (await NotesProduct.findById(productId).lean()) as INotesProduct | null;
    if (!product || !product.isActive) {
      return NextResponse.json(
        { success: false, error: 'Product not found or unavailable.' },
        { status: 404 }
      );
    }

    const session = await verifyStudentRequest(req);
    const buyerUserId = session?.userId ?? null;

    // Resolve referrer with strict anti-self-referral check
    const referrer = await resolveValidReferrer({
      referralCode,
      buyerUserId,
      buyerStudentEmail: studentEmailCheck.normalized,
      buyerGoogleEmail: googleEmailCheck.normalized,
    });

    // Calculate wallet discount if buyer is signed in & opted to use wallet
    let walletToUse = 0;
    let cashToPay = product.price;

    if (useWallet && buyerUserId) {
      // Reconcile or expire any recent pending wallet-applied orders for this user to avoid double-spend
      const thirtyMinsAgo = new Date(Date.now() - 30 * 60 * 1000);
      const pendingWalletOrders = (await NotesOrder.find({
        buyerUserId,
        paymentStatus: 'pending',
        walletAmountUsed: { $gt: 0 },
        createdAt: { $gte: thirtyMinsAgo },
      })) as INotesOrder[];

      for (const pOrder of pendingWalletOrders) {
        try {
          const rec = await reconcilePendingOrderWithRazorpay(pOrder);
          if (!rec.reconciled) {
            pOrder.paymentStatus = 'failed';
            pOrder.walletAmountUsed = 0;
            await pOrder.save();
          }
        } catch {
          pOrder.paymentStatus = 'failed';
          pOrder.walletAmountUsed = 0;
          await pOrder.save();
        }
      }

      const freshBuyer = (await StudentUser.findById(buyerUserId)
        .select('walletBalance')
        .lean()) as { walletBalance?: number } | null;

      const calc = computeWalletDiscount(product.price, freshBuyer?.walletBalance ?? 0);
      walletToUse = calc.walletToUse;
      cashToPay = calc.cashToPay;
    }

    // 100% covered by wallet (₹0 cash to pay) -> deduct atomically & fulfill immediately without Razorpay
    if (cashToPay === 0 && walletToUse > 0 && buyerUserId) {
      const deducted = await StudentUser.findOneAndUpdate(
        { _id: buyerUserId, walletBalance: { $gte: walletToUse } },
        { $inc: { walletBalance: -walletToUse, totalWalletUsed: walletToUse } },
        { new: true }
      );

      if (!deducted) {
        return NextResponse.json(
          { success: false, error: 'Insufficient wallet balance. Please refresh and try again.' },
          { status: 409 }
        );
      }

      const walletOrderId = `wallet_${new mongoose.Types.ObjectId().toString()}`;
      const order = await NotesOrder.create({
        studentName: studentName.trim(),
        studentEmail: studentEmailCheck.normalized,
        googleEmail: googleEmailCheck.normalized,
        mobileNumber: mobileNumber?.trim() ?? '',
        productId: product._id,
        razorpayOrderId: walletOrderId,
        razorpayPaymentId: 'WALLET_CREDIT',
        paymentStatus: 'paid',
        accessStatus: 'pending',
        buyerUserId,
        originalPrice: product.price,
        walletAmountUsed: walletToUse,
        cashAmountPaid: 0,
        walletDeducted: true,
        referredByUserId: referrer?._id ?? null,
        referralCode: referrer?.referralCode ?? '',
        referralRewardAmount: 0, // anti-loop: ₹0 cash paid -> ₹0 referral reward
        referralRewarded: true,
      });

      const result = await fulfillNotesOrder(order, { sendNotifications: true });

      return NextResponse.json({
        success: true,
        paidByWallet: true,
        orderId: order._id.toString(),
        amount: 0,
        originalPrice: product.price,
        walletAmountUsed: walletToUse,
        accessStatus: result.accessStatus,
        driveFolderUrl: result.driveFolderUrl,
        productName: product.name,
      });
    }

    // Standard or partial Razorpay checkout (minimum ₹1 enforced)
    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const rpOrder = await razorpay.orders.create({
      amount: cashToPay * 100,
      currency: 'INR',
      receipt: `notes_${Date.now()}`,
    });

    const order = await NotesOrder.create({
      studentName: studentName.trim(),
      studentEmail: studentEmailCheck.normalized,
      googleEmail: googleEmailCheck.normalized,
      mobileNumber: mobileNumber?.trim() ?? '',
      productId: product._id,
      razorpayOrderId: rpOrder.id,
      paymentStatus: 'pending',
      accessStatus: 'pending',
      buyerUserId,
      originalPrice: product.price,
      walletAmountUsed: walletToUse,
      cashAmountPaid: cashToPay,
      walletDeducted: false,
      referredByUserId: referrer?._id ?? null,
      referralCode: referrer?.referralCode ?? '',
      referralRewardAmount: 0,
      referralRewarded: false,
    });

    return NextResponse.json({
      success: true,
      paidByWallet: false,
      orderId: order._id.toString(),
      razorpayOrderId: rpOrder.id,
      amount: cashToPay,
      originalPrice: product.price,
      walletAmountUsed: walletToUse,
      currency: 'INR',
      productName: product.name,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('[notes/create-order]', err);
    return NextResponse.json({ success: false, error: 'Failed to create order.' }, { status: 500 });
  }
}
