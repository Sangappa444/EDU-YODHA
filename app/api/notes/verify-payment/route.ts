import { NextRequest, NextResponse } from 'next/server';
import crypto from 'crypto';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import { grantDriveAccess, permissionExists, driveFolderUrl } from '@/lib/googleDrive';
import { sendNotesAccessEmail } from '@/lib/email';
import { sendOwnerWhatsApp } from '@/lib/whatsapp';

async function grantAccessWithRetry(folderId: string, googleEmail: string, retries = 3): Promise<string> {
  for (let i = 0; i < retries; i++) {
    try {
      const { exists, permissionId } = await permissionExists(folderId, googleEmail);
      if (exists) return permissionId;
      return await grantDriveAccess(folderId, googleEmail);
    } catch (err) {
      if (i === retries - 1) throw err;
      await new Promise((r) => setTimeout(r, 1500 * (i + 1)));
    }
  }
  throw new Error('Drive grant failed after retries');
}

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json() as {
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
      const product = await NotesProduct.findById(order.productId).lean() as INotesProduct | null;
      return NextResponse.json({
        success: true,
        accessStatus: 'granted',
        driveFolderUrl: driveFolderUrl(product?.googleDriveFolderId ?? ''),
        message: 'Access already granted.',
      });
    }

    // 3. Mark paid
    order.razorpayPaymentId = razorpayPaymentId;
    order.paymentStatus = 'paid';
    await order.save();

    // 4. Fetch product
    const product = await NotesProduct.findById(order.productId).lean() as INotesProduct | null;
    if (!product) {
      return NextResponse.json({ success: false, error: 'Product not found.' }, { status: 404 });
    }

    // 5. Grant Drive access
    let permissionId = '';
    let accessStatus: 'granted' | 'failed' = 'failed';
    try {
      permissionId = await grantAccessWithRetry(product.googleDriveFolderId, order.googleEmail);
      accessStatus = 'granted';
    } catch (driveErr) {
      console.error('[Drive access grant failed]', driveErr);
    }

    // 6. Save result
    order.accessStatus = accessStatus;
    order.drivePermissionId = permissionId;
    await order.save();

    // 7. Send email + WhatsApp owner alert
    if (accessStatus === 'granted') {
      const folderUrl = driveFolderUrl(product.googleDriveFolderId);

      // Email to student (free via AWS SES / Resend)
      try {
        await sendNotesAccessEmail({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          googleEmail: order.googleEmail,
          productName: product.name,
          razorpayPaymentId,
          driveFolderUrl: folderUrl,
        });
      } catch (emailErr) {
        console.error('[Email send failed]', emailErr);
      }

      // WhatsApp alert to owner only
      try {
        await sendOwnerWhatsApp({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          mobileNumber: order.mobileNumber,
          productName: product.name,
          price: product.price,
          googleEmail: order.googleEmail,
          razorpayPaymentId,
        });
      } catch (waErr) {
        console.error('[WhatsApp owner alert failed]', waErr);
      }
    }

    return NextResponse.json({
      success: true,
      accessStatus,
      driveFolderUrl: accessStatus === 'granted' ? driveFolderUrl(product.googleDriveFolderId) : null,
      orderId: order._id.toString(),
      message: accessStatus === 'granted'
        ? 'Payment verified and Drive access granted!'
        : 'Payment confirmed. Drive access is being processed.',
    });
  } catch (err) {
    console.error('[notes/verify-payment]', err);
    return NextResponse.json({ success: false, error: 'Verification failed.' }, { status: 500 });
  }
}
