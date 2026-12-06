import Razorpay from 'razorpay';
import { INotesOrder } from '@/lib/models/NotesOrder';
import { fulfillNotesOrder } from '@/lib/notesFulfillment';

let cachedRazorpay: Razorpay | null = null;

function getRazorpayClient(): Razorpay {
  if (!cachedRazorpay) {
    cachedRazorpay = new Razorpay({
      key_id: process.env.RAZORPAY_KEY_ID!,
      key_secret: process.env.RAZORPAY_KEY_SECRET!,
    });
  }
  return cachedRazorpay;
}

/**
 * Check Razorpay for a captured payment on a pending NotesOrder.
 * If Razorpay confirms capture (e.g. student closed tab or webhook dropped),
 * marks the order paid and immediately fulfills Drive access + notifications.
 */
export async function reconcilePendingOrderWithRazorpay(
  order: INotesOrder
): Promise<{ reconciled: boolean; accessStatus?: 'granted' | 'failed' }> {
  if (order.paymentStatus === 'paid' || !order.razorpayOrderId) {
    return { reconciled: false };
  }

  const razorpay = getRazorpayClient();
  const payments = await razorpay.orders.fetchPayments(order.razorpayOrderId);
  const captured = (payments.items ?? []).find((p) => p.status === 'captured');

  if (!captured) {
    return { reconciled: false };
  }

  order.razorpayPaymentId = captured.id;
  order.paymentStatus = 'paid';
  await order.save();

  const result = await fulfillNotesOrder(order, { sendNotifications: true });
  return { reconciled: true, accessStatus: result.accessStatus };
}
