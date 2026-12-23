import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyStudentRequest } from '@/lib/studentAuth';
import { resolveValidReferrer } from '@/lib/referrals';

export async function GET(req: NextRequest) {
  const code = (req.nextUrl.searchParams.get('code') || '').trim().toUpperCase();
  if (!code) {
    return NextResponse.json({ valid: false });
  }

  await connectDB();
  const session = await verifyStudentRequest(req);

  const referrer = await resolveValidReferrer({
    referralCode: code,
    buyerUserId: session?.userId,
    buyerStudentEmail: session?.email,
    buyerGoogleEmail: session?.email,
  });

  if (!referrer) {
    return NextResponse.json({ valid: false });
  }

  const firstName = (referrer.name || 'A friend').split(' ')[0];
  return NextResponse.json({
    valid: true,
    referralCode: referrer.referralCode,
    referrerFirstName: firstName,
  });
}
