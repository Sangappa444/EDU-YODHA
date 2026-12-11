import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import InternshipCampaignRecipient from '@/lib/models/InternshipCampaignRecipient';
import { WHATSAPP_GROUP_URL } from '@/lib/internshipCampaignEmail';

function maskEmail(email: string): string {
  const [local, domain] = email.split('@');
  if (!local || !domain) return email;
  const shown = local.slice(0, Math.min(3, local.length));
  return `${shown}***@${domain}`;
}

export async function GET(req: NextRequest) {
  const token = (req.nextUrl.searchParams.get('token') || '').trim();
  if (!token) {
    return NextResponse.json({ success: false, error: 'Invalid response link.' }, { status: 400 });
  }

  await connectDB();
  const recipient = await InternshipCampaignRecipient.findOne({ responseToken: token }).lean() as {
    email: string;
    studentName?: string;
    status: string;
    respondedAt?: Date;
  } | null;

  if (!recipient) {
    return NextResponse.json({ success: false, error: 'Response link not found.' }, { status: 404 });
  }

  return NextResponse.json({
    success: true,
    maskedEmail: maskEmail(recipient.email),
    studentName: recipient.studentName || '',
    status: recipient.status,
    respondedAt: recipient.respondedAt ?? null,
    whatsappUrl: WHATSAPP_GROUP_URL,
  });
}

export async function POST(req: NextRequest) {
  try {
    const body = (await req.json()) as { token?: string; action?: string };
    const token = (body.token || '').trim();
    const action = (body.action || '').trim();

    if (!token || (action !== 'more-time' && action !== 'decline')) {
      return NextResponse.json({ success: false, error: 'Invalid request.' }, { status: 400 });
    }

    await connectDB();
    const recipient = await InternshipCampaignRecipient.findOne({ responseToken: token });
    if (!recipient) {
      return NextResponse.json({ success: false, error: 'Response link not found.' }, { status: 404 });
    }

    // Do not overwrite an already completed payment status
    if (recipient.status !== 'Payment Completed') {
      recipient.status = action === 'more-time' ? 'Interested – Needs More Time' : 'Declined';
      recipient.respondedAt = new Date();
      await recipient.save();
    }

    return NextResponse.json({
      success: true,
      status: recipient.status,
      whatsappUrl: WHATSAPP_GROUP_URL,
    });
  } catch (err) {
    console.error('[internship-response POST]', err);
    return NextResponse.json({ success: false, error: 'Failed to record response.' }, { status: 500 });
  }
}
