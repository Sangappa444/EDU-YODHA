import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct from '@/lib/models/NotesProduct';
import { driveFolderUrl } from '@/lib/googleDrive';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';
import { reconcilePendingOrderWithRazorpay } from '@/lib/razorpayReconcile';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = (await req.json()) as { email: string };
    const email = (body.email || '').trim().toLowerCase();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'Valid email is required.' }, { status: 400 });
    }

    // Reconcile up to 5 recent pending orders from the last 48h in case redirect/webhook dropped
    const twoDaysAgo = new Date(Date.now() - 48 * 60 * 60 * 1000);
    const pendingOrders = await NotesOrder.find({
      $or: [{ studentEmail: email }, { googleEmail: email }],
      paymentStatus: 'pending',
      createdAt: { $gte: twoDaysAgo },
    })
      .sort({ createdAt: -1 })
      .limit(5);

    for (const pending of pendingOrders) {
      try {
        await reconcilePendingOrderWithRazorpay(pending);
      } catch (err) {
        console.warn('[my-orders razorpay reconcile failed]', pending._id, err);
      }
    }

    // Find all paid orders for this student email OR google email
    const orders = await NotesOrder.find({
      $or: [{ studentEmail: email }, { googleEmail: email }],
      paymentStatus: 'paid',
    }).sort({ createdAt: -1 });

    if (orders.length === 0) {
      return NextResponse.json({ success: false, error: 'No orders found for this email.' }, { status: 404 });
    }

    // Fetch product details & self-heal any paid order whose Drive access hasn't been granted yet
    const enriched = await Promise.all(
      orders.map(async (order) => {
        if (order.accessStatus === 'failed' || order.accessStatus === 'pending') {
          try {
            await fulfillNotesOrder(order, { sendNotifications: true });
          } catch (err) {
            console.error('[my-orders self-heal failed]', order._id, err);
          }
        }

        const product = (await NotesProduct.findById(order.productId).lean()) as {
          name?: string;
          description?: string;
          price?: number;
          googleDriveFolderId?: string;
          category?: string;
        } | null;

        const effectiveFolderId = order.driveFolderId || product?.googleDriveFolderId || '';

        return {
          orderId: order._id?.toString(),
          razorpayPaymentId: order.razorpayPaymentId,
          productName: product?.name ?? 'Study Material',
          description: product?.description ?? '',
          price: order.originalPrice && order.originalPrice > 0 ? order.originalPrice : (product?.price ?? 0),
          walletAmountUsed: order.walletAmountUsed ?? 0,
          cashAmountPaid:
            typeof order.cashAmountPaid === 'number' && order.originalPrice
              ? order.cashAmountPaid
              : (product?.price ?? 0),
          category: product?.category ?? 'others',
          accessStatus: order.accessStatus,
          lastError: order.lastError || '',
          driveFolderUrl:
            order.accessStatus === 'granted' && effectiveFolderId
              ? driveFolderUrl(effectiveFolderId)
              : null,
          googleEmail: order.googleEmail,
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          mobileNumber: order.mobileNumber,
          purchasedAt: order.createdAt,
        };
      })
    );

    return NextResponse.json({ success: true, orders: enriched });
  } catch (err) {
    console.error('[my-orders]', err);
    return NextResponse.json({ success: false, error: 'Something went wrong.' }, { status: 500 });
  }
}
