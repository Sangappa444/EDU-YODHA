import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';

export const maxDuration = 60;

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = (await req.json()) as {
      razorpayPaymentId: string;
      razorpayOrderId: string;
      razorpaySignature: string;
    };
    const { razorpayPaymentId, razorpayOrderId, razorpaySignature } = body;

    // 1. Verify signature
    const expectedSig = crypto
      .createHmac('sha256', process.env.RAZORPAY_KEY_SECRET!)
      .update(`${razorpayOrderId}|${razorpayPaymentId}`)
      .digest('hex');

    if (expectedSig !== razorpaySignature) {
      return NextResponse.json({ success: false, error: 'Invalid payment signature.' }, { status: 400 });
    }

    // 2. Find order
    const order = await NotesOrder.findOne({ razorpayOrderId });
    if (!order) {
      return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
    }

    // Idempotency
    if (order.paymentStatus === 'paid' && order.accessStatus === 'granted') {
      const result = await fulfillNotesOrder(order, { sendNotifications: false });
      return NextResponse.json({
        success: true,
        accessStatus: 'granted',
        driveFolderUrl: result.driveFolderUrl,
        orderId: order._id.toString(),
        message: 'Access already granted.',
      });
    }

    // 3. Mark paid
    order.razorpayPaymentId = razorpayPaymentId;
    order.paymentStatus = 'paid';
    await order.save();

    // 4. Fulfill Drive access (with auto-batching) + email/SMS
    const result = await fulfillNotesOrder(order, { sendNotifications: true });

    return NextResponse.json({
      success: true,
      accessStatus: result.accessStatus,
      driveFolderUrl: result.driveFolderUrl,
      orderId: order._id.toString(),
      message:
        result.accessStatus === 'granted'
          ? 'Payment verified and Drive access granted!'
          : 'Payment confirmed. Drive access is being processed.',
    });
  } catch (err) {
    console.error('[notes/verify-payment]', err);
    return NextResponse.json({ success: false, error: 'Verification failed.' }, { status: 500 });
  }
}
