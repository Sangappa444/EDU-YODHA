/**
 * Email utility using AWS SES via Nodemailer SMTP.
 * Required env vars:
 *   AWS_SES_SMTP_HOST     (e.g. email-smtp.ap-south-1.amazonaws.com)
 *   AWS_SES_SMTP_PORT     (587)
 *   AWS_SES_SMTP_USER     (SMTP username from SES SMTP credentials)
 *   AWS_SES_SMTP_PASS     (SMTP password from SES SMTP credentials)
 *   AWS_SES_FROM_EMAIL    (verified sender email, e.g. sangappaa92@gmail.com)
 */

import nodemailer from 'nodemailer';

function getTransporter() {
  const host = process.env.AWS_SES_SMTP_HOST || 'email-smtp.ap-south-1.amazonaws.com';
  const port = parseInt(process.env.AWS_SES_SMTP_PORT || '587', 10);
  const user = process.env.AWS_SES_SMTP_USER;
  const pass = process.env.AWS_SES_SMTP_PASS;

  if (!user || !pass) {
    throw new Error('Missing AWS_SES_SMTP_USER or AWS_SES_SMTP_PASS env vars.');
  }

  return nodemailer.createTransport({
    host,
    port,
    secure: false, // STARTTLS
    auth: { user, pass },
  });
}

export async function sendNotesAccessEmail(params: {
  studentName: string;
  studentEmail: string;
  googleEmail: string;
  productName: string;
  razorpayPaymentId: string;
  driveFolderUrl: string;
}) {
  const transporter = getTransporter();
  const from = process.env.AWS_SES_FROM_EMAIL || 'sangappaa92@gmail.com';

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:0;">
  <div style="max-width:600px;margin:40px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);">
    <!-- Header -->
    <div style="background:#0f172a;padding:32px 40px;">
      <h1 style="color:#ffffff;font-size:22px;margin:0;">EDU YODHA LLP</h1>
      <p style="color:#94a3b8;margin:4px 0 0;font-size:14px;">Your Notes Are Ready!</p>
    </div>
    <!-- Body -->
    <div style="padding:40px;">
      <p style="color:#0f172a;font-size:16px;margin:0 0 16px;">Hi <strong>${params.studentName}</strong>,</p>
      <p style="color:#475569;font-size:15px;line-height:1.6;margin:0 0 24px;">
        Great news! Your purchase of <strong>${params.productName}</strong> is confirmed and your study materials are now accessible.
      </p>

      <!-- Access Box -->
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:24px;margin-bottom:24px;">
        <p style="color:#1e40af;font-weight:700;font-size:14px;margin:0 0 12px;text-transform:uppercase;letter-spacing:0.05em;">📂 Your Google Drive Access</p>
        <p style="color:#374151;font-size:14px;margin:0 0 8px;">Open the link below using your Google account:</p>
        <p style="color:#1e40af;font-size:14px;margin:0 0 16px;word-break:break-all;"><strong>${params.googleEmail}</strong></p>
        <a href="${params.driveFolderUrl}"
           style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:12px 28px;border-radius:8px;font-weight:700;font-size:15px;">
          Open Study Materials →
        </a>
      </div>

      <!-- Payment Confirmation -->
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#15803d;font-weight:700;font-size:13px;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.05em;">✅ Payment Confirmed</p>
        <table style="width:100%;font-size:13px;color:#374151;">
          <tr><td style="padding:4px 0;color:#6b7280;">Product</td><td style="padding:4px 0;font-weight:600;">${params.productName}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280;">Payment ID</td><td style="padding:4px 0;font-family:monospace;">${params.razorpayPaymentId}</td></tr>
          <tr><td style="padding:4px 0;color:#6b7280;">Google Account</td><td style="padding:4px 0;">${params.googleEmail}</td></tr>
        </table>
      </div>

      <!-- Instructions -->
      <div style="background:#fafafa;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#0f172a;font-weight:700;font-size:14px;margin:0 0 12px;">📋 How to Access Your Notes</p>
        <ol style="color:#475569;font-size:14px;line-height:1.8;margin:0;padding-left:20px;">
          <li>Click the "Open Study Materials" button above.</li>
          <li>Sign in to Google with <strong>${params.googleEmail}</strong>.</li>
          <li>You will see all your purchased study materials.</li>
          <li>You can view and read the notes from Google Drive (download is restricted).</li>
        </ol>
      </div>

      <p style="color:#94a3b8;font-size:13px;text-align:center;margin:0;">
        Need help? Contact us at <a href="mailto:eduyodha1@gmail.com" style="color:#1e40af;">eduyodha1@gmail.com</a>
      </p>
    </div>
    <!-- Footer -->
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:20px 40px;text-align:center;">
      <p style="color:#94a3b8;font-size:12px;margin:0;">© 2026 EDU YODHA LLP · Innov8, Prestige Tech Platina, Bengaluru, Karnataka, India.</p>
    </div>
  </div>
</body>
</html>
  `.trim();

  await transporter.sendMail({
    from: `EDU YODHA <${from}>`,
    to: params.studentEmail,
    subject: `✅ Your EDU YODHA Notes Are Ready — ${params.productName}`,
    html,
  });
}
