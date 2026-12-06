import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import { driveFolderUrl } from '@/lib/googleDrive';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';
import { reconcilePendingOrderWithRazorpay } from '@/lib/razorpayReconcile';

export async function GET(req: NextRequest) {
  const orderId = req.nextUrl.searchParams.get('orderId');
  if (!orderId) {
    return NextResponse.json({ success: false, error: 'orderId required.' }, { status: 400 });
  }

  await connectDB();
  const order = await NotesOrder.findById(orderId);
  if (!order) {
    return NextResponse.json({ success: false, error: 'Order not found.' }, { status: 404 });
  }

  const product = (await NotesProduct.findById(order.productId).lean()) as INotesProduct | null;

  // Reconcile pending payments directly with Razorpay in case redirect/webhook missed
  if (order.paymentStatus === 'pending') {
    try {
      await reconcilePendingOrderWithRazorpay(order);
    } catch (err) {
      console.error('[order-status razorpay reconcile failed]', err);
    }
  }

  // Self-heal: if paid but access wasn't granted yet, attempt fulfillment immediately
  if (order.paymentStatus === 'paid' && (order.accessStatus === 'failed' || order.accessStatus === 'pending')) {
    try {
      await fulfillNotesOrder(order, { sendNotifications: true });
    } catch (err) {
      console.error('[order-status self-heal failed]', err);
    }
  }

  const effectiveFolderId = order.driveFolderId || product?.googleDriveFolderId || '';

  return NextResponse.json({
    success: true,
    paymentStatus: order.paymentStatus,
    accessStatus: order.accessStatus,
    productName: product?.name ?? '',
    driveFolderUrl:
      order.accessStatus === 'granted' && effectiveFolderId
        ? driveFolderUrl(effectiveFolderId)
        : null,
  });
}
