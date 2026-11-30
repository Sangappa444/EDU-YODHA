/**
 * WhatsApp owner alert using CallMeBot (100% FREE, no credit card).
 *
 * Setup (one-time, takes 2 minutes):
 *   1. Save +34 644 86 20 85 in your WhatsApp contacts as "CallMeBot"
 *   2. Send this exact message to that number on WhatsApp:
 *        I allow callmebot to send me messages
 *   3. You'll receive your API key in reply (e.g. 1234567)
 *   4. Add to .env.local:
 *        CALLMEBOT_API_KEY=1234567
 *        OWNER_WHATSAPP=917353129776   (91 + your 10-digit number, no +)
 *
 * That's it — unlimited free WhatsApp messages to your number!
 */

export async function sendOwnerWhatsApp(params: {
  studentName: string;
  studentEmail: string;
  mobileNumber?: string;
  productName: string;
  price: number;
  googleEmail: string;
  razorpayPaymentId: string;
}) {
  const apiKey = process.env.CALLMEBOT_API_KEY;
  const phone = process.env.OWNER_WHATSAPP; // e.g. 917353129776

  if (!apiKey || !phone) return; // skip gracefully if not configured

  const message =
    `🛍️ New EDU YODHA Sale!\n` +
    `👤 ${params.studentName}\n` +
    `📧 ${params.studentEmail}\n` +
    `📱 ${params.mobileNumber || '—'}\n` +
    `📚 ${params.productName}\n` +
    `💵 ₹${params.price}\n` +
    `🔑 ${params.googleEmail}\n` +
    `🧾 ${params.razorpayPaymentId}\n` +
    `✅ Drive access granted!`;

  const url = `https://api.callmebot.com/whatsapp.php?phone=${phone}&text=${encodeURIComponent(message)}&apikey=${apiKey}`;

  const res = await fetch(url);
  if (!res.ok) {
    throw new Error(`CallMeBot error: ${res.status} ${await res.text()}`);
  }
}
