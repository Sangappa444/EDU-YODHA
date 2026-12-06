import { NextRequest, NextResponse } from 'next/server';
import Razorpay from 'razorpay';
import { connectDB } from '@/lib/db';
import NotesProduct, { INotesProduct } from '@/lib/models/NotesProduct';
import NotesOrder from '@/lib/models/NotesOrder';
import { checkEmail } from '@/lib/emailValidation';

export async function POST(req: NextRequest) {
  try {
    await connectDB();

    const body = await req.json() as {
      productId: string;
      studentName: string;
      studentEmail: string;
      googleEmail: string;
      mobileNumber?: string;
    };

    const { productId, studentName, studentEmail, googleEmail, mobileNumber } = body;

    if (!productId || !studentName?.trim() || !studentEmail?.trim() || !googleEmail?.trim()) {
      return NextResponse.json({ success: false, error: 'All required fields must be filled.' }, { status: 400 });
    }
    const studentEmailCheck = checkEmail(studentEmail ?? '', { requireGoogle: false });
    if (!studentEmailCheck.valid) {
      return NextResponse.json(
        { success: false, error: studentEmailCheck.error ?? 'Invalid email address.', field: 'studentEmail', suggestion: studentEmailCheck.suggestion },
        { status: 400 }
      );
    }

    const googleEmailCheck = checkEmail(googleEmail ?? '', { requireGoogle: true });
    if (!googleEmailCheck.valid) {
      return NextResponse.json(
        { success: false, error: googleEmailCheck.error ?? 'Invalid Google email address.', field: 'googleEmail', suggestion: googleEmailCheck.suggestion },
        { status: 400 }
      );
    }

    const product = await NotesProduct.findById(productId).lean() as INotesProduct | null;
    if (!product || !product.isActive) {
      return NextResponse.json({ success: false, error: 'Product not found or unavailable.' }, { status: 404 });
    }

    const razorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });

    const rpOrder = await razorpay.orders.create({
      amount: product.price * 100,
      currency: 'INR',
      receipt: `notes_${Date.now()}`,
    });

    const order = await NotesOrder.create({
      studentName: studentName.trim(),
      studentEmail: studentEmailCheck.normalized,
      googleEmail: googleEmailCheck.normalized,
      mobileNumber: mobileNumber?.trim() ?? '',
      productId: product._id,
      razorpayOrderId: rpOrder.id,
      paymentStatus: 'pending',
      accessStatus: 'pending',
    });

    return NextResponse.json({
      success: true,
      orderId: order._id.toString(),
      razorpayOrderId: rpOrder.id,
      amount: product.price,
      currency: 'INR',
      productName: product.name,
      keyId: process.env.NEXT_PUBLIC_RAZORPAY_KEY_ID,
    });
  } catch (err) {
    console.error('[notes/create-order]', err);
    return NextResponse.json({ success: false, error: 'Failed to create order.' }, { status: 500 });
  }
}
