import { NextRequest, NextResponse } from 'next/server';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct from '@/lib/models/NotesProduct';
import { driveFolderUrl } from '@/lib/googleDrive';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = (await req.json()) as { email: string };
    const email = (body.email || '').trim().toLowerCase();

    if (!email || !email.includes('@')) {
      return NextResponse.json({ success: false, error: 'Valid email is required.' }, { status: 400 });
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
          price: product?.price ?? 0,
          category: product?.category ?? 'others',
          accessStatus: order.accessStatus,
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
