import crypto from 'crypto';
import mongoose from 'mongoose';
import StudentUser, { IStudentUser } from '@/lib/models/StudentUser';
import { INotesOrder } from '@/lib/models/NotesOrder';

export const REFERRAL_REWARD_RATE = 0.12; // 12%

export function calculateReferralReward(cashAmountPaid: number): number {
  if (!Number.isFinite(cashAmountPaid) || cashAmountPaid <= 0) return 0;
  return Math.round(cashAmountPaid * REFERRAL_REWARD_RATE);
}

/**
 * Compute wallet discount & remaining Razorpay payable amount.
 * Enforces Razorpay minimum ₹1 whenever remaining amount > 0;
 * allows ₹0 (100% wallet-paid) when wallet >= productPrice.
 */
export function computeWalletDiscount(
  productPrice: number,
  availableWallet: number
): { walletToUse: number; cashToPay: number } {
  const price = Math.max(0, Math.round(productPrice));
  const available = Math.max(0, Math.floor(availableWallet));

  if (price === 0 || available <= 0) {
    return { walletToUse: 0, cashToPay: price };
  }

  if (available >= price) {
    return { walletToUse: price, cashToPay: 0 };
  }

  // Partial payment via Razorpay requires at least ₹1
  const maxPartialDiscount = Math.max(0, price - 1);
  const walletToUse = Math.min(available, maxPartialDiscount);
  const cashToPay = price - walletToUse;

  return { walletToUse, cashToPay };
}

function generateCandidateCode(nameOrEmail: string): string {
  const prefix =
    nameOrEmail
      .replace(/[^a-zA-Z0-9]/g, '')
      .toUpperCase()
      .slice(0, 4) || 'EY';
  const suffix = crypto.randomBytes(3).toString('hex').toUpperCase().slice(0, 4);
  return `${prefix}${suffix}`;
}

/**
 * Ensure a student user has a unique uppercase referralCode.
 */
export async function ensureStudentReferralCode(
  userId: string | mongoose.Types.ObjectId
): Promise<IStudentUser | null> {
  const user = (await StudentUser.findById(userId)) as IStudentUser | null;
  if (!user) return null;
  if (user.referralCode) return user;

  for (let attempt = 0; attempt < 6; attempt++) {
    const candidate = generateCandidateCode(user.name || user.email);
    try {
      const updated = (await StudentUser.findOneAndUpdate(
        { _id: user._id, $or: [{ referralCode: { $exists: false } }, { referralCode: '' }, { referralCode: null }] },
        { $set: { referralCode: candidate } },
        { new: true }
      )) as IStudentUser | null;
      if (updated?.referralCode) return updated;
      const fresh = (await StudentUser.findById(user._id)) as IStudentUser | null;
      if (fresh?.referralCode) return fresh;
    } catch {
      // Retry on rare collision
    }
  }
  return (await StudentUser.findById(user._id)) as IStudentUser | null;
}

/**
 * Look up a valid referrer and enforce anti-self-referral protections.
 */
export async function resolveValidReferrer(params: {
  referralCode?: string | null;
  buyerUserId?: string | null;
  buyerStudentEmail?: string;
  buyerGoogleEmail?: string;
}): Promise<IStudentUser | null> {
  const code = (params.referralCode || '').trim().toUpperCase();
  if (!code || code.length < 3) return null;

  const referrer = (await StudentUser.findOne({
    referralCode: code,
    referralBlocked: { $ne: true },
  })) as IStudentUser | null;

  if (!referrer) return null;

  const refEmail = (referrer.email || '').trim().toLowerCase();
  const sEmail = (params.buyerStudentEmail || '').trim().toLowerCase();
  const gEmail = (params.buyerGoogleEmail || '').trim().toLowerCase();

  if (params.buyerUserId && String(referrer._id) === String(params.buyerUserId)) {
    return null;
  }
  if (refEmail && (refEmail === sEmail || refEmail === gEmail)) {
    return null;
  }

  return referrer;
}

/**
 * Idempotently settle:
 * 1) Wallet deduction on the buyer (when walletAmountUsed > 0)
 * 2) 12% referral reward on the referrer based strictly on cashAmountPaid (anti-loop)
 */
export async function settleOrderWalletAndReferral(order: INotesOrder): Promise<void> {
  if (order.paymentStatus !== 'paid') return;

  let dirty = false;

  // 1. Settle buyer wallet deduction once
  const walletUsed = Math.max(0, Math.round(order.walletAmountUsed ?? 0));
  if (walletUsed > 0 && !order.walletDeducted && order.buyerUserId) {
    const deductedUser = await StudentUser.findOneAndUpdate(
      { _id: order.buyerUserId, walletBalance: { $gte: walletUsed } },
      { $inc: { walletBalance: -walletUsed, totalWalletUsed: walletUsed } },
      { new: true }
    );
    if (deductedUser) {
      order.walletDeducted = true;
      dirty = true;
    }
  } else if (walletUsed === 0 && !order.walletDeducted) {
    order.walletDeducted = true;
    dirty = true;
  }

  // 2. Settle 12% referral credit once (calculated only on actual cashAmountPaid)
  if (order.referredByUserId && !order.referralRewarded) {
    const referrer = (await StudentUser.findById(order.referredByUserId).lean()) as {
      _id: mongoose.Types.ObjectId;
      email?: string;
      referralBlocked?: boolean;
    } | null;

    const refEmail = (referrer?.email || '').trim().toLowerCase();
    const isSelfReferral =
      !referrer ||
      referrer.referralBlocked ||
      (order.buyerUserId && String(referrer._id) === String(order.buyerUserId)) ||
      (refEmail &&
        (refEmail === order.studentEmail.trim().toLowerCase() ||
          refEmail === order.googleEmail.trim().toLowerCase()));

    if (isSelfReferral) {
      order.referralRewardAmount = 0;
      order.referralRewarded = true;
      dirty = true;
    } else {
      const cashBase =
        typeof order.cashAmountPaid === 'number' && order.cashAmountPaid >= 0
          ? order.cashAmountPaid
          : Math.max(0, (order.originalPrice ?? 0) - walletUsed);

      const reward = calculateReferralReward(cashBase);
      if (reward > 0) {
        await StudentUser.updateOne(
          { _id: referrer._id, referralBlocked: { $ne: true } },
          {
            $inc: {
              walletBalance: reward,
              totalReferralEarned: reward,
              referralCount: 1,
            },
          }
        );
      }
      order.referralRewardAmount = reward;
      order.referralRewarded = true;
      dirty = true;
    }
  }

  if (dirty) {
    await order.save();
  }
}
