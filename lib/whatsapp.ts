/**
 * WhatsApp notification utility using Twilio.
 *
 * Required env vars:
 *   TWILIO_ACCOUNT_SID   – From Twilio Console
 *   TWILIO_AUTH_TOKEN    – From Twilio Console
 *   TWILIO_WHATSAPP_FROM – e.g. whatsapp:+14155238886 (sandbox) or your approved number
 *   OWNER_WHATSAPP       – Owner's WhatsApp number e.g. +919876543210 (gets order alerts)
 *
 * Optional (for student messages):
 *   Student's mobileNumber is passed in – if missing, student message is skipped.
 *
 * NOTE: In Twilio Sandbox mode, the student must first send "join <sandbox-word>"
 * to the sandbox number to opt-in before receiving messages.
 * In production (approved number + template), no opt-in is needed.
 */

import twilio from 'twilio';

function getClient() {
  const sid = process.env.TWILIO_ACCOUNT_SID;
  const token = process.env.TWILIO_AUTH_TOKEN;
  if (!sid || !token) throw new Error('Missing TWILIO_ACCOUNT_SID or TWILIO_AUTH_TOKEN');
  return twilio(sid, token);
}

function formatPhone(phone: string): string {
  // Ensure it starts with + and country code
  const digits = phone.replace(/\D/g, '');
  if (digits.startsWith('91') && digits.length === 12) return `+${digits}`;
  if (digits.length === 10) return `+91${digits}`; // India default
  return `+${digits}`;
}

/** Send WhatsApp message to the student after purchase */
export async function sendStudentWhatsApp(params: {
  mobileNumber: string;
  studentName: string;
  productName: string;
  driveFolderUrl: string;
  googleEmail: string;
  razorpayPaymentId: string;
}) {
  const from = process.env.TWILIO_WHATSAPP_FROM;
  if (!from || !params.mobileNumber?.trim()) return; // skip gracefully

  const to = `whatsapp:${formatPhone(params.mobileNumber)}`;
  const body = `✅ *EDU YODHA – Purchase Confirmed!* 🎓

Hi *${params.studentName}*! Your study material is ready.

📚 *${params.productName}*

📂 *Open your notes:*
${params.driveFolderUrl}

🔑 Use Google account: ${params.googleEmail}

🧾 Payment ID: ${params.razorpayPaymentId}

Need help? Email us: eduyodha1@gmail.com

*EDU YODHA LLP* | eduyodha.com 🇮🇳`;

  const client = getClient();
  await client.messages.create({ from, to, body });
}

/** Send WhatsApp alert to the owner when a new order is placed */
export async function sendOwnerWhatsApp(params: {
  studentName: string;
  studentEmail: string;
  mobileNumber?: string;
  productName: string;
  price: number;
  googleEmail: string;
  razorpayPaymentId: string;
}) {
  const from = process.env.TWILIO_WHATSAPP_FROM;
  const ownerPhone = process.env.OWNER_WHATSAPP;
  if (!from || !ownerPhone) return; // skip gracefully

  const to = `whatsapp:${formatPhone(ownerPhone)}`;
  const body = `🛍️ *New EDU YODHA Sale!* 💰

👤 *Student:* ${params.studentName}
📧 Email: ${params.studentEmail}
📱 Mobile: ${params.mobileNumber || '—'}
📚 *Product:* ${params.productName}
💵 *Amount:* ₹${params.price}
🔑 Google: ${params.googleEmail}
🧾 Payment ID: ${params.razorpayPaymentId}

✅ Drive access granted automatically!`;

  const client = getClient();
  await client.messages.create({ from, to, body });
}
