import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import { verifyAdminRequest } from '@/lib/adminAuth';
import OfferLetterLog from '@/lib/models/OfferLetterLog';
import {
  OfferLetterData,
  buildOfferLetterEmail,
  getOfferSenderEmail,
  getOfferTransporter,
  sendOfferLetterEmail,
} from '@/lib/offerLetterEmail';

export const maxDuration = 60;

interface StudentRecipientInput {
  studentName: string;
  email: string;
  domain?: string;
  usn?: string;
  college?: string;
}

function isSambhramStudent(r: StudentRecipientInput): boolean {
  const text = `${r.college || ''} ${r.email || ''} ${r.studentName || ''} ${r.usn || ''}`.toLowerCase();
  if (text.includes('sambhram')) return true;
  if (/^1st\d{2}[a-z]{2}\d{3}$/i.test((r.usn || '').trim())) return true;
  return false;
}

export async function GET(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  await connectDB();
  const logs = await OfferLetterLog.find().sort({ sentAt: -1 }).limit(200).lean();
  return NextResponse.json({ success: true, logs });
}

export async function POST(req: NextRequest) {
  if (!(await verifyAdminRequest(req))) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
  }

  try {
    const body = (await req.json()) as {
      mode: 'preview' | 'test' | 'send-all';
      testEmail?: string;
      offerRef?: string;
      recipients?: StudentRecipientInput[];
      defaults?: {
        domain?: string;
        offerDate?: string;
        startDate?: string;
        duration?: string;
        mode?: string;
        signatoryName?: string;
        signatoryTitle?: string;
      };
    };

    const defaults = {
      domain: body.defaults?.domain?.trim() || 'Full Stack Web Development',
      offerDate: body.defaults?.offerDate?.trim() || '23 December 2026',
      startDate: body.defaults?.startDate?.trim() || 'To Be Announced',
      duration: body.defaults?.duration?.trim() || '3 Months',
      mode: body.defaults?.mode?.trim() || 'Online / Remote',
      signatoryName: body.defaults?.signatoryName?.trim() || 'Sangappa Angadi',
      signatoryTitle: body.defaults?.signatoryTitle?.trim() || 'Founder & Managing Partner, EDU YODHA LLP',
    };

    if (body.mode === 'preview') {
      const sample: OfferLetterData = {
        studentName: body.recipients?.[0]?.studentName || 'Student Name',
        studentEmail: body.recipients?.[0]?.email || 'student@example.com',
        usn: body.recipients?.[0]?.usn || '',
        domain: body.recipients?.[0]?.domain || defaults.domain,
        offerRef: body.offerRef?.trim() || 'EY/VTU/INT/2026/001',
        offerDate: defaults.offerDate,
        startDate: defaults.startDate,
        duration: defaults.duration,
        mode: defaults.mode,
        signatoryName: defaults.signatoryName,
        signatoryTitle: defaults.signatoryTitle,
      };
      const built = buildOfferLetterEmail(sample);
      return NextResponse.json({
        success: true,
        from: `EDU YODHA LLP <${getOfferSenderEmail()}>`,
        subject: built.subject,
        html: built.html,
      });
    }

    if (body.mode === 'test') {
      const testEmail = (body.testEmail || '').trim().toLowerCase();
      if (!testEmail || !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(testEmail)) {
        return NextResponse.json({ success: false, error: 'Valid test email is required.' }, { status: 400 });
      }
      await sendOfferLetterEmail({
        studentName: body.recipients?.[0]?.studentName || 'Student',
        studentEmail: testEmail,
        usn: body.recipients?.[0]?.usn || '',
        domain: body.recipients?.[0]?.domain || defaults.domain,
        offerRef: body.offerRef?.trim() || 'EY/VTU/INT/2026/PREVIEW',
        offerDate: defaults.offerDate,
        startDate: defaults.startDate,
        duration: defaults.duration,
        mode: defaults.mode,
        signatoryName: defaults.signatoryName,
        signatoryTitle: defaults.signatoryTitle,
      });
      return NextResponse.json({ success: true, sentTo: testEmail });
    }

    if (body.mode === 'send-all') {
      const validList = (body.recipients ?? []).filter(
        (r) => r.email && /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(r.email.trim())
      );
      if (validList.length === 0) {
        return NextResponse.json({ success: false, error: 'No valid student emails provided.' }, { status: 400 });
      }

      const skippedSambhram: string[] = [];
      const list = validList.filter((r) => {
        if (isSambhramStudent(r)) {
          skippedSambhram.push(`${r.studentName || r.email}${r.usn ? ` (${r.usn})` : ''}`);
          return false;
        }
        return true;
      });

      if (list.length === 0) {
        return NextResponse.json({
          success: true,
          attempted: 0,
          sent: 0,
          failed: 0,
          skippedSambhram,
          errors: [],
        });
      }

      await connectDB();
      const existingCount = await OfferLetterLog.countDocuments({ status: 'sent' });
      const tx = getOfferTransporter();
      let sent = 0;
      let failed = 0;
      const errors: string[] = [];

      try {
        for (let i = 0; i < list.length; i++) {
          const r = list[i];
          const refNum = `EY/VTU/INT/2026/${String(existingCount + i + 1).padStart(3, '0')}`;
          const letterData: OfferLetterData = {
            studentName: (r.studentName || '').trim() || 'Student',
            studentEmail: r.email.trim().toLowerCase(),
            usn: (r.usn || '').trim(),
            domain: (r.domain || '').trim() || defaults.domain,
            offerRef: refNum,
            offerDate: defaults.offerDate,
            startDate: defaults.startDate,
            duration: defaults.duration,
            mode: defaults.mode,
            signatoryName: defaults.signatoryName,
            signatoryTitle: defaults.signatoryTitle,
          };

          try {
            await sendOfferLetterEmail(letterData, tx);
            await OfferLetterLog.create({
              ...letterData,
              status: 'sent',
              error: '',
              sentAt: new Date(),
            });
            sent++;
          } catch (err) {
            const errStr = String(err).slice(0, 200);
            await OfferLetterLog.create({
              ...letterData,
              status: 'failed',
              error: errStr,
              sentAt: new Date(),
            });
            failed++;
            errors.push(`${r.email}: ${errStr}`);
          }
          await new Promise((res) => setTimeout(res, 120));
        }
      } finally {
        tx.close();
      }

      return NextResponse.json({
        success: true,
        attempted: list.length,
        sent,
        failed,
        skippedSambhram,
        errors,
      });
    }

    return NextResponse.json({ success: false, error: 'Invalid mode.' }, { status: 400 });
  } catch (err) {
    console.error('[admin/offer-letters]', err);
    return NextResponse.json({ success: false, error: String(err) }, { status: 500 });
  }
}
