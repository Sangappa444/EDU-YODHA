import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import InternshipCampaignRecipient, {
  IInternshipCampaignRecipient,
} from '@/lib/models/InternshipCampaignRecipient';
import {
  CAMPAIGN_KEY,
  CAMPAIGN_OPTIONS,
  getCampaignTransporter,
  isUsingCustomSmtp,
  sendCampaignEmail,
} from '@/lib/internshipCampaignEmail';

export const maxDuration = 60;

function resolveCampaignKey(raw?: string | null): string {
  const key = (raw || '').trim();
  if (CAMPAIGN_OPTIONS.some((c) => c.key === key)) return key;
  return CAMPAIGN_KEY;
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      mode: 'test' | 'send-all' | 'retry-failed';
      campaignKey?: string;
      testEmail?: string;
      approvedPreview?: boolean;
    };

    const campaignKey = resolveCampaignKey(body.campaignKey);

    if (body.mode === 'test') {
      const testEmail = (body.testEmail || '').trim().toLowerCase();
      if (!testEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(testEmail)) {
        return NextResponse.json({ success: false, error: 'Valid test email is required.' }, { status: 400 });
      }
      await sendCampaignEmail({
        toEmail: testEmail,
        responseToken: 'sample-preview-token',
        studentName: 'Sangappa',
        campaignKey,
      });
      return NextResponse.json({ success: true, mode: 'test', sentTo: testEmail });
    }

    // Safety requirement: never send to students without explicit preview approval
    if (!body.approvedPreview) {
      return NextResponse.json(
        { success: false, error: 'Preview approval is required before sending campaign emails.' },
        { status: 400 }
      );
    }

    await connectDB();

    const filter =
      body.mode === 'retry-failed'
        ? { campaignKey, emailStatus: 'failed' }
        : { campaignKey, emailStatus: 'pending' };

    // Strict duplicate prevention: never include recipients already marked emailStatus === 'sent'
    const targets = (await InternshipCampaignRecipient.find(filter)
      .sort({ createdAt: 1 })) as IInternshipCampaignRecipient[];

    if (targets.length === 0) {
      return NextResponse.json({
        success: true,
        attempted: 0,
        sent: 0,
        failed: 0,
        message: 'No pending recipients left to send.',
      });
    }

    let sent = 0;
    let failed = 0;
    const transporter = getCampaignTransporter();
    const paceMs = isUsingCustomSmtp() ? 250 : 100;

    try {
      for (const recipient of targets) {
        if (recipient.emailStatus === 'sent') continue;
        try {
          await sendCampaignEmail({
            toEmail: recipient.email,
            responseToken: recipient.responseToken,
            studentName: recipient.studentName || '',
            campaignKey,
            transporter,
          });
          recipient.emailStatus = 'sent';
          recipient.sentAt = new Date();
          recipient.lastError = '';
          if (recipient.status === 'Email Delivery Failed') {
            recipient.status = 'No Response';
          }
          await recipient.save();
          sent++;
        } catch (sendErr) {
          recipient.emailStatus = 'failed';
          recipient.status = 'Email Delivery Failed';
          recipient.lastError = String(sendErr).slice(0, 300);
          await recipient.save();
          failed++;
        }
        await new Promise((r) => setTimeout(r, paceMs));
      }
    } finally {
      transporter.close();
    }

    return NextResponse.json({
      success: true,
      attempted: targets.length,
      sent,
      failed,
    });
  } catch (err) {
    console.error('[admin/campaign/send POST]', err);
    return NextResponse.json(
      { success: false, error: String(err) || 'Campaign send failed.' },
      { status: 500 }
    );
  }
}
