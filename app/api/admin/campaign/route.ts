import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import InternshipCampaignRecipient, {
  CAMPAIGN_STATUSES,
  CampaignStatus,
  IInternshipCampaignRecipient,
} from '@/lib/models/InternshipCampaignRecipient';
import {
  CAMPAIGN_KEY,
  CAMPAIGN_OPTIONS,
  WHATSAPP_GROUP_URL,
  buildCampaignEmailContent,
  getCampaignReplyToEmail,
  getCampaignSenderEmail,
  getCampaignSubject,
} from '@/lib/internshipCampaignEmail';

function resolveCampaignKey(raw?: string | null): string {
  const key = (raw || '').trim();
  if (CAMPAIGN_OPTIONS.some((c) => c.key === key)) return key;
  return CAMPAIGN_KEY;
}

function isValidEmail(email: string): boolean {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email) && !email.includes('*');
}

interface ParsedStudent {
  email: string;
  studentName?: string;
  usn?: string;
}

function parseInputRecipients(
  rawText?: string,
  items?: ParsedStudent[]
): { valid: ParsedStudent[]; invalid: string[] } {
  const validMap = new Map<string, ParsedStudent>();
  const invalid: string[] = [];

  if (Array.isArray(items)) {
    for (const item of items) {
      const clean = (item.email || '').trim().toLowerCase();
      if (!clean) continue;
      if (!isValidEmail(clean)) {
        invalid.push(item.email);
        continue;
      }
      if (!validMap.has(clean)) {
        validMap.set(clean, {
          email: clean,
          studentName: item.studentName?.trim() || '',
          usn: item.usn?.trim() || '',
        });
      }
    }
  }

  if (rawText && rawText.trim()) {
    const lines = rawText.split(/\r?\n/);
    for (const line of lines) {
      const emailMatches = line.match(/[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}/g);
      if (emailMatches && emailMatches.length > 0) {
        // Handle CSV or line with name + email
        const parts = line.split(/[,\t;|]+/).map((s) => s.trim());
        for (const em of emailMatches) {
          const clean = em.toLowerCase();
          if (!isValidEmail(clean)) {
            invalid.push(em);
            continue;
          }
          if (!validMap.has(clean)) {
            const possibleName =
              parts.length > 1
                ? parts.find((p) => p && !p.includes('@') && !/^usn$/i.test(p)) || ''
                : '';
            validMap.set(clean, { email: clean, studentName: possibleName, usn: '' });
          }
        }
      } else {
        const tokens = line.split(/[\s,;]+/).filter(Boolean);
        for (const tok of tokens) {
          if (tok.includes('@')) invalid.push(tok);
        }
      }
    }
  }

  return { valid: Array.from(validMap.values()), invalid };
}

export async function GET(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();

  const campaignKey = resolveCampaignKey(req.nextUrl.searchParams.get('campaignKey'));

  const recipients = (await InternshipCampaignRecipient.find({ campaignKey })
    .sort({ createdAt: 1, email: 1 })
    .lean()) as unknown as IInternshipCampaignRecipient[];

  const stats = {
    total: recipients.length,
    paymentCompleted: recipients.filter((r) => r.status === 'Payment Completed').length,
    needsMoreTime: recipients.filter((r) => r.status === 'Interested – Needs More Time').length,
    declined: recipients.filter((r) => r.status === 'Declined').length,
    noResponse: recipients.filter((r) => r.status === 'No Response').length,
    deliveryFailed: recipients.filter((r) => r.status === 'Email Delivery Failed').length,
    sentCount: recipients.filter((r) => r.emailStatus === 'sent').length,
    pendingSendCount: recipients.filter((r) => r.emailStatus !== 'sent').length,
  };

  const samplePreview = buildCampaignEmailContent({
    responseToken: 'sample-preview-token',
    studentName: 'Student',
    campaignKey,
  });

  return NextResponse.json({
    success: true,
    campaignKey,
    campaigns: CAMPAIGN_OPTIONS,
    recipients,
    stats,
    preview: {
      from: `EDU YODHA LLP <${getCampaignSenderEmail()}>`,
      replyTo: getCampaignReplyToEmail(),
      subject: getCampaignSubject(campaignKey),
      whatsappUrl: WHATSAPP_GROUP_URL,
      html: samplePreview.html,
    },
  });
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      campaignKey?: string;
      rawText?: string;
      recipients?: ParsedStudent[];
    };

    const campaignKey = resolveCampaignKey(body.campaignKey);

    const { valid, invalid } = parseInputRecipients(body.rawText, body.recipients);
    if (valid.length === 0) {
      return NextResponse.json(
        { success: false, error: 'No valid student email addresses found.', invalid },
        { status: 400 }
      );
    }

    await connectDB();

    const existingDocs = (await InternshipCampaignRecipient.find({
      campaignKey,
      email: { $in: valid.map((v) => v.email) },
    })
      .select('email')
      .lean()) as unknown as Array<{ email: string }>;

    const existingSet = new Set(existingDocs.map((d) => d.email.toLowerCase()));
    const toInsert = valid
      .filter((v) => !existingSet.has(v.email))
      .map((v) => ({
        campaignKey,
        email: v.email,
        studentName: v.studentName || '',
        usn: v.usn || '',
        status: 'No Response' as CampaignStatus,
        emailStatus: 'pending' as const,
        responseToken: crypto.randomBytes(24).toString('hex'),
      }));

    if (toInsert.length > 0) {
      await InternshipCampaignRecipient.insertMany(toInsert, { ordered: false });
    }

    return NextResponse.json({
      success: true,
      added: toInsert.length,
      skippedDuplicates: valid.length - toInsert.length,
      invalid,
    });
  } catch (err) {
    console.error('[admin/campaign POST]', err);
    return NextResponse.json({ success: false, error: 'Failed to import recipients.' }, { status: 500 });
  }
}

export async function PATCH(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      id: string;
      status?: CampaignStatus;
      notes?: string;
    };

    if (!body.id) {
      return NextResponse.json({ success: false, error: 'Recipient id required.' }, { status: 400 });
    }

    const update: Record<string, unknown> = {};
    if (body.status !== undefined) {
      if (!CAMPAIGN_STATUSES.includes(body.status)) {
        return NextResponse.json({ success: false, error: 'Invalid status.' }, { status: 400 });
      }
      update.status = body.status;
      if (body.status !== 'No Response') {
        update.respondedAt = new Date();
      }
    }
    if (body.notes !== undefined) {
      update.notes = body.notes;
    }

    await connectDB();
    const updated = await InternshipCampaignRecipient.findByIdAndUpdate(
      body.id,
      update,
      { new: true }
    );

    return NextResponse.json({ success: true, recipient: updated });
  } catch (err) {
    console.error('[admin/campaign PATCH]', err);
    return NextResponse.json({ success: false, error: 'Update failed.' }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  const id = req.nextUrl.searchParams.get('id');
  if (!id) {
    return NextResponse.json({ success: false, error: 'id required.' }, { status: 400 });
  }

  await connectDB();
  await InternshipCampaignRecipient.findByIdAndDelete(id);
  return NextResponse.json({ success: true });
}
