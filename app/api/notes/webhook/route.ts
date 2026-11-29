import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import WebhookEvent from '@/lib/models/WebhookEvent';
import { grantDriveAccess, permissionExists, driveFolderUrl } from '@/lib/googleDrive';
import { sendNotesAccessEmail } from '@/lib/email';

export async function POST(req: NextRequest) {
  const rawBody = await req.text();
  const signature = req.headers.get('x-razorpay-signature') ?? '';
  const webhookSecret = process.env.RAZORPAY_WEBHOOK_SECRET;

  if (webhookSecret) {
    const expectedSig = crypto
      .createHmac('sha256', webhookSecret)
      .update(rawBody)
      .digest('hex');
    if (expectedSig !== signature) {
      return NextResponse.json({ error: 'Invalid webhook signature.' }, { status: 400 });
    }
  }

  let payload: Record<string, unknown>;
  try {
    payload = JSON.parse(rawBody) as Record<string, unknown>;
  } catch {
    return NextResponse.json({ error: 'Invalid JSON.' }, { status: 400 });
  }

  const eventId = (payload.event_id ?? payload.id ?? `${Date.now()}`) as string;
  const eventType = payload.event as string;

  await connectDB();

  const existing = await WebhookEvent.findOne({ razorpayEventId: eventId });
  if (existing) {
    await WebhookEvent.updateOne({ razorpayEventId: eventId }, { processingStatus: 'duplicate' });
    return NextResponse.json({ received: true, status: 'duplicate' });
  }

  const webhookDoc = await WebhookEvent.create({
    razorpayEventId: eventId,
    eventType,
    processingStatus: 'received',
    payload,
  });

  if (eventType !== 'payment.captured' && eventType !== 'order.paid') {
    return NextResponse.json({ received: true, status: 'ignored' });
  }

  try {
    const paymentEntity = (
      (payload.payload as Record<string, unknown>)?.payment as Record<string, unknown>
    )?.entity as Record<string, unknown> | undefined;

    const razorpayOrderId = paymentEntity?.order_id as string;
    const razorpayPaymentId = paymentEntity?.id as string;

    if (!razorpayOrderId) {
      webhookDoc.processingStatus = 'failed';
      await webhookDoc.save();
      return NextResponse.json({ received: true, status: 'no_order_id' });
    }

    const order = await NotesOrder.findOne({ razorpayOrderId });
    if (!order) {
      webhookDoc.processingStatus = 'failed';
      await webhookDoc.save();
      return NextResponse.json({ received: true, status: 'order_not_found' });
    }

    if (order.paymentStatus === 'paid' && order.accessStatus === 'granted') {
      webhookDoc.processingStatus = 'duplicate';
      await webhookDoc.save();
      return NextResponse.json({ received: true, status: 'already_processed' });
    }

    order.razorpayPaymentId = razorpayPaymentId ?? order.razorpayPaymentId;
    order.paymentStatus = 'paid';
    await order.save();

    const product = await NotesProduct.findById(order.productId).lean() as INotesProduct | null;
    if (!product) {
      webhookDoc.processingStatus = 'failed';
      await webhookDoc.save();
      return NextResponse.json({ received: true, status: 'product_not_found' });
    }

    try {
      const { exists, permissionId: existingPid } = await permissionExists(
        product.googleDriveFolderId, order.googleEmail
      );
      const permissionId = exists
        ? existingPid
        : await grantDriveAccess(product.googleDriveFolderId, order.googleEmail);
      order.accessStatus = 'granted';
      order.drivePermissionId = permissionId;
    } catch (driveErr) {
      console.error('[Webhook Drive grant failed]', driveErr);
      order.accessStatus = 'failed';
    }
    await order.save();

    if (order.accessStatus === 'granted') {
      try {
        await sendNotesAccessEmail({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          googleEmail: order.googleEmail,
          productName: product.name,
          razorpayPaymentId: order.razorpayPaymentId,
          driveFolderUrl: driveFolderUrl(product.googleDriveFolderId),
        });
      } catch (emailErr) {
        console.error('[Webhook email failed]', emailErr);
      }
    }

    webhookDoc.processingStatus = order.accessStatus === 'granted' ? 'processed' : 'failed';
    await webhookDoc.save();

    return NextResponse.json({ received: true, status: order.accessStatus });
  } catch (err) {
    console.error('[notes/webhook]', err);
    webhookDoc.processingStatus = 'failed';
    await webhookDoc.save();
    return NextResponse.json({ received: true, status: 'error' });
  }
}
