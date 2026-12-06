import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import { checkEmail } from '@/lib/emailValidation';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';

export const maxDuration = 60;

/**
 * Self-serve recovery for students whose paid order failed Drive sharing
 * due to a typo or non-Google email (e.g. @yahoo.co.in / @gmial.com).
 * Requires matching the original lookup email (studentEmail or googleEmail).
 */
export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = (await req.json()) as {
      orderId?: string;
      lookupEmail?: string;
      newGoogleEmail?: string;
    };

    const orderId = (body.orderId || '').trim();
    const lookupEmail = (body.lookupEmail || '').trim().toLowerCase();
    const newGoogleEmail = (body.newGoogleEmail || '').trim();

    if (!orderId || !lookupEmail || !newGoogleEmail) {
      return NextResponse.json(
        { success: false, error: 'Order ID and email are required.' },
        { status: 400 }
      );
    }

    const emailCheck = checkEmail(newGoogleEmail, { requireGoogle: true });
    if (!emailCheck.valid) {
      return NextResponse.json(
        { success: false, error: emailCheck.error ?? 'Invalid Google email.', suggestion: emailCheck.suggestion },
        { status: 400 }
      );
    }

    const order = await NotesOrder.findById(orderId);
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    }

    const matchesOwner =
      order.studentEmail.toLowerCase() === lookupEmail ||
      order.googleEmail.toLowerCase() === lookupEmail;
    if (!matchesOwner) {
      return NextResponse.json({ success: false, error: 'Order email mismatch.' }, { status: 403 });
    }

    if (order.paymentStatus !== 'paid') {
      return NextResponse.json({ success: false, error: 'Order payment is not confirmed.' }, { status: 400 });
    }

    if (order.accessStatus === 'granted') {
      const existing = await fulfillNotesOrder(order, { sendNotifications: false });
      return NextResponse.json({
        success: true,
        accessStatus: 'granted',
        driveFolderUrl: existing.driveFolderUrl,
        googleEmail: order.googleEmail,
      });
    }

    order.googleEmail = emailCheck.normalized;
    order.accessStatus = 'pending';
    order.lastError = '';
    await order.save();

    const result = await fulfillNotesOrder(order, { sendNotifications: true });

    return NextResponse.json({
      success: result.accessStatus === 'granted',
      accessStatus: result.accessStatus,
      driveFolderUrl: result.driveFolderUrl,
      googleEmail: order.googleEmail,
      error: result.error,
    });
  } catch (err) {
    console.error('[notes/update-google-email]', err);
    return NextResponse.json({ success: false, error: 'Failed to update Google email.' }, { status: 500 });
  }
}
