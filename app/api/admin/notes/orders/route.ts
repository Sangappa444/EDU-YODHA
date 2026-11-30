import { NextRequest, NextResponse } from 'next/server';
import { jwtVerify } from 'jose';
import { connectDB } from '@/lib/db';
import NotesOrder from '@/lib/models/NotesOrder';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import { grantDriveAccess, revokeDriveAccess, permissionExists, driveFolderUrl } from '@/lib/googleDrive';
import { sendNotesAccessEmail } from '@/lib/email';
import { sendOwnerWhatsApp } from '@/lib/whatsapp';

async function isAdmin(req: NextRequest): Promise<boolean> {
  try {
    const token = req.cookies.get('admin_token')?.value;
    if (!token) return false;
    const secret = new TextEncoder().encode(process.env.JWT_SECRET || 'eduyodha-fallback-secret');
    await jwtVerify(token, secret);
    return true;
  } catch { return false; }
}

export async function GET(req: NextRequest) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  await connectDB();

  const search = req.nextUrl.searchParams.get('search') ?? '';
  const query = search
    ? {
        $or: [
          { studentEmail: { $regex: search, $options: 'i' } },
          { googleEmail: { $regex: search, $options: 'i' } },
          { studentName: { $regex: search, $options: 'i' } },
        ],
      }
    : {};

  const orders = await NotesOrder.find(query)
    .populate('productId', 'name price googleDriveFolderId')
    .sort({ createdAt: -1 })
    .lean();

  return NextResponse.json({ success: true, orders });
}

export async function PATCH(req: NextRequest) {
  if (!(await isAdmin(req))) return NextResponse.json({ error: 'Unauthorized.' }, { status: 401 });
  await connectDB();

  const body = await req.json() as { orderId: string; action: 'retry' | 'revoke' };
  const { orderId, action } = body;

  const order = await NotesOrder.findById(orderId);
  if (!order) return NextResponse.json({ error: 'Order not found.' }, { status: 404 });

  const product = await NotesProduct.findById(order.productId).lean() as INotesProduct | null;
  if (!product) return NextResponse.json({ error: 'Product not found.' }, { status: 404 });

  if (action === 'retry') {
    if (order.paymentStatus !== 'paid') {
      return NextResponse.json({ error: 'Payment not confirmed for this order.' }, { status: 400 });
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
      await order.save();

      try {
        await sendNotesAccessEmail({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          googleEmail: order.googleEmail,
          productName: product.name,
          razorpayPaymentId: order.razorpayPaymentId,
          driveFolderUrl: driveFolderUrl(product.googleDriveFolderId),
        });
      } catch { /* email failure non-critical */ }

      try {
        await sendOwnerWhatsApp({
          studentName: order.studentName,
          studentEmail: order.studentEmail,
          mobileNumber: order.mobileNumber,
          productName: product.name,
          price: product.price,
          googleEmail: order.googleEmail,
          razorpayPaymentId: order.razorpayPaymentId,
        });
      } catch { /* whatsapp failure non-critical */ }

      return NextResponse.json({ success: true, accessStatus: 'granted' });
    } catch (err) {
      order.accessStatus = 'failed';
      await order.save();
      console.error('[Admin retry drive]', err);
      return NextResponse.json({ error: 'Drive access grant failed.', details: String(err) }, { status: 500 });
    }
  }

  if (action === 'revoke') {
    if (order.accessStatus !== 'granted' || !order.drivePermissionId) {
      return NextResponse.json({ error: 'No active Drive permission to revoke.' }, { status: 400 });
    }
    try {
      await revokeDriveAccess(product.googleDriveFolderId, order.drivePermissionId);
      order.accessStatus = 'revoked';
      order.drivePermissionId = '';
      await order.save();
      return NextResponse.json({ success: true, accessStatus: 'revoked' });
    } catch (err) {
      console.error('[Admin revoke drive]', err);
      return NextResponse.json({ error: 'Revoke failed.', details: String(err) }, { status: 500 });
    }
  }

  return NextResponse.json({ error: 'Invalid action.' }, { status: 400 });
}
