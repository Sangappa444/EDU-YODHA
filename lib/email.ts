/**
 * Email utility using AWS SES via Nodemailer SMTP.
 * Required env vars:
 *   AWS_SES_SMTP_HOST     (e.g. email-smtp.ap-south-1.amazonaws.com)
 *   AWS_SES_SMTP_PORT     (587)
 *   AWS_SES_SMTP_USER     (SMTP username from SES SMTP credentials)
 *   AWS_SES_SMTP_PASS     (SMTP password from SES SMTP credentials)
 *   AWS_SES_FROM_EMAIL    (verified sender email, e.g. sangappaa92@gmail.com or noreply@eduyodha.com)
 */

import nodemailer from 'nodemailer';

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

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

export function getNotesSenderEmail(): string {
  return process.env.NOTES_FROM_EMAIL || 'notes@eduyodha.com';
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
  const from = getNotesSenderEmail();

  const safeName = escapeHtml(params.studentName);
  const safeProduct = escapeHtml(params.productName);
  const safeGoogleEmail = escapeHtml(params.googleEmail);
  const safePaymentId = escapeHtml(params.razorpayPaymentId);

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,sans-serif;background:#f8fafc;margin:0;padding:0;">
  <div style="max-width:600px;margin:32px auto;background:#ffffff;border-radius:16px;overflow:hidden;box-shadow:0 4px 24px rgba(0,0,0,0.08);border:1px solid #e2e8f0;">
    <!-- Header -->
    <div style="background:linear-gradient(135deg,#0f172a 0%,#1e40af 100%);padding:32px 36px;text-align:center;">
      <div style="display:inline-block;background:#ffffff;padding:6px 10px;border-radius:12px;margin-bottom:10px;">
        <img src="https://eduyodha.com/eduyodha-logo.jpg" alt="EDU YODHA LLP" width="76" style="display:block;width:76px;height:auto;border:0;" />
      </div>
      <div>
        <a href="https://www.eduyodha.com" style="color:#ffffff;font-size:22px;font-weight:800;text-decoration:none;letter-spacing:0.5px;">EDU YODHA</a>
        <p style="color:#93c5fd;margin:6px 0 0;font-size:13px;">www.eduyodha.com</p>
      </div>
      <div style="margin-top:18px;background:rgba(255,255,255,0.12);border-radius:12px;padding:16px 20px;">
        <p style="color:#ffffff;font-size:22px;font-weight:700;margin:0;">🎉 Congratulations, ${safeName}!</p>
        <p style="color:#e0f2fe;font-size:14px;margin:8px 0 0;line-height:1.5;">
          You have unlocked <strong>${safeProduct}</strong>
        </p>
      </div>
    </div>

    <!-- Body -->
    <div style="padding:36px;">
      <p style="color:#334155;font-size:15px;line-height:1.7;margin:0 0 24px;">
        Thank you for learning with <a href="https://www.eduyodha.com" style="color:#1e40af;font-weight:700;text-decoration:none;">eduyodha.com</a>! Your payment is confirmed and your study materials for <strong>${safeProduct}</strong> are ready. Best wishes for your exam preparation!
      </p>

      <!-- Access Box -->
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:12px;padding:24px;margin-bottom:24px;text-align:center;">
        <p style="color:#1e40af;font-weight:700;font-size:13px;margin:0 0 8px;text-transform:uppercase;letter-spacing:0.06em;">📂 Instant Google Drive Access</p>
        <p style="color:#475569;font-size:13px;margin:0 0 14px;">
          Sign in with Google account: <strong style="color:#0f172a;">${safeGoogleEmail}</strong>
        </p>
        <a href="${params.driveFolderUrl}"
           style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:14px 28px;border-radius:10px;font-weight:700;font-size:15px;">
          Open ${safeProduct} →
        </a>
      </div>

      <!-- Payment Confirmation -->
      <div style="background:#f0fdf4;border:1px solid #bbf7d0;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#15803d;font-weight:700;font-size:13px;margin:0 0 10px;text-transform:uppercase;letter-spacing:0.05em;">✅ Purchase & Receipt Summary</p>
        <table style="width:100%;font-size:13px;color:#374151;border-collapse:collapse;">
          <tr><td style="padding:5px 0;color:#6b7280;width:36%;">Subject</td><td style="padding:5px 0;font-weight:700;color:#0f172a;">${safeProduct}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Payment ID</td><td style="padding:5px 0;font-family:monospace;">${safePaymentId}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Google Account</td><td style="padding:5px 0;">${safeGoogleEmail}</td></tr>
          <tr><td style="padding:5px 0;color:#6b7280;">Order Backup</td><td style="padding:5px 0;"><a href="https://www.eduyodha.com/my-orders" style="color:#1e40af;font-weight:600;text-decoration:none;">www.eduyodha.com/my-orders</a></td></tr>
        </table>
      </div>

      <!-- Instructions -->
      <div style="background:#f8fafc;border:1px solid #e2e8f0;border-radius:12px;padding:20px;margin-bottom:24px;">
        <p style="color:#0f172a;font-weight:700;font-size:14px;margin:0 0 10px;">📋 How to Open Your Notes</p>
        <ol style="color:#475569;font-size:13px;line-height:1.8;margin:0;padding-left:18px;">
          <li>Click the <strong>Open</strong> button above to launch Google Drive.</li>
          <li>Sign in with <strong>${safeGoogleEmail}</strong>.</li>
          <li>Read your notes anytime (view-only mode; download is restricted).</li>
          <li>Lost this email later? Visit <a href="https://www.eduyodha.com/my-orders" style="color:#1e40af;font-weight:600;">eduyodha.com/my-orders</a> anytime to get your link &amp; receipt.</li>
        </ol>
      </div>

      <!-- Explore More -->
      <div style="text-align:center;margin-bottom:20px;">
        <a href="https://www.eduyodha.com/notes" style="display:inline-block;border:1px solid #cbd5e1;color:#0f172a;text-decoration:none;padding:10px 20px;border-radius:8px;font-size:13px;font-weight:600;">
          Explore More Notes on eduyodha.com →
        </a>
      </div>

      <p style="color:#94a3b8;font-size:12px;text-align:center;margin:0;">
        Need help? Email us at <a href="mailto:eduyodha1@gmail.com" style="color:#1e40af;">eduyodha1@gmail.com</a>
      </p>
    </div>

    <!-- Footer -->
    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:18px 36px;text-align:center;">
      <p style="color:#64748b;font-size:12px;margin:0 0 4px;">
        <a href="https://www.eduyodha.com" style="color:#1e40af;font-weight:700;text-decoration:none;">www.eduyodha.com</a> · EDU YODHA LLP
      </p>
      <p style="color:#94a3b8;font-size:11px;margin:0;">Innov8, Prestige Tech Platina, Bengaluru, Karnataka, India.</p>
    </div>
  </div>
</body>
</html>
  `.trim();

  await transporter.sendMail({
    from: `EDU YODHA (eduyodha.com) <${from}>`,
    replyTo: 'eduyodha1@gmail.com',
    to: params.studentEmail,
    subject: `🎉 Congratulations! Your ${params.productName} Notes Are Ready — eduyodha.com`,
    html,
  });
}

let lastAlertSentAt = 0;

/**
 * Send an operational alert email to the owner when Drive fulfillment fails
 * for a valid paid order (throttled to at most once every 30 minutes).
 */
export async function sendAdminAlertEmail(params: {
  subject: string;
  summary: string;
}) {
  const now = Date.now();
  if (now - lastAlertSentAt < 30 * 60 * 1000) return;

  const transporter = getTransporter();
  const from = process.env.AWS_SES_FROM_EMAIL || 'sangappaa92@gmail.com';
  const to = process.env.ADMIN_ALERT_EMAIL || from;

  lastAlertSentAt = now;

  await transporter.sendMail({
    from: `EDU YODHA Monitor <${from}>`,
    to,
    subject: `[EDU YODHA ALERT] ${params.subject}`,
    text: `${params.summary}\n\nTimestamp: ${new Date().toISOString()}\nSite: https://www.eduyodha.com`,
  });
}

export function buildPendingProductReminderContent(params: {
  studentName: string;
  productId: string;
  productName: string;
  productDescription?: string;
  price: number;
}) {
  const safeName = escapeHtml(params.studentName || 'Student');
  const safeProduct = escapeHtml(params.productName);
  const safeDesc = escapeHtml(
    (params.productDescription || 'Complete curated study notes with instant Google Drive access.').slice(0, 180)
  );
  const buyUrl = `https://eduyodha.com/notes?product=${encodeURIComponent(params.productId)}`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;margin:0;padding:0;color:#1e293b;">
  <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <div style="background:#0f172a;padding:22px 28px;text-align:center;">
      <div style="display:inline-block;background:#ffffff;padding:6px 10px;border-radius:10px;margin-bottom:10px;">
        <img src="https://eduyodha.com/eduyodha-logo.jpg" alt="EDU YODHA LLP" width="76" style="display:block;width:76px;height:auto;border:0;" />
      </div>
      <div>
        <a href="https://eduyodha.com" style="color:#ffffff;font-size:20px;font-weight:700;text-decoration:none;letter-spacing:0.4px;">EDU YODHA LLP</a>
        <p style="color:#cbd5e1;font-size:12px;margin:4px 0 0;">VTU Approved Company · Official Study Materials</p>
      </div>
    </div>

    <div style="padding:28px;font-size:15px;line-height:1.68;color:#334155;">
      <p style="margin:0 0 14px;">Dear ${safeName},</p>
      <p style="margin:0 0 14px;">
        We noticed you recently filled out your details for <strong>${safeProduct}</strong> on <a href="https://eduyodha.com/notes" style="color:#1e40af;font-weight:600;text-decoration:none;">eduyodha.com</a>, but your payment wasn&apos;t completed yet.
      </p>
      <p style="margin:0 0 18px;">
        Your selected study material is ready — you can finish your order in one click below and get <strong>instant Google Drive access</strong> right after payment.
      </p>

      <div style="background:#f0f9ff;border-left:4px solid #1e40af;border-radius:8px;padding:18px 20px;margin:18px 0;">
        <p style="margin:0 0 6px;font-weight:700;color:#0f172a;font-size:16px;">${safeProduct}</p>
        <p style="margin:0 0 10px;font-size:13px;color:#475569;">${safeDesc}</p>
        <p style="margin:0 0 14px;font-size:16px;font-weight:800;color:#1e40af;">Price: ₹${params.price}</p>
        <a href="${buyUrl}" style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:12px 22px;border-radius:8px;font-weight:700;font-size:14px;">
          Complete Order &amp; Unlock Notes →
        </a>
      </div>

      <p style="margin:0 0 10px;font-size:14px;color:#334155;"><strong>What happens after payment:</strong></p>
      <ul style="margin:0 0 18px;padding-left:18px;font-size:14px;color:#475569;line-height:1.7;">
        <li>Instant Google Drive view-only access granted automatically to your Gmail.</li>
        <li>Official confirmation email &amp; downloadable payment receipt sent right away.</li>
        <li>Access your purchased notes anytime at <a href="https://eduyodha.com/my-orders" style="color:#1e40af;">eduyodha.com/my-orders</a>.</li>
      </ul>

      <p style="margin:0 0 18px;font-size:13px;color:#64748b;">
        Already paid and didn&apos;t see your link? Visit <a href="https://eduyodha.com/my-orders" style="color:#1e40af;font-weight:600;">eduyodha.com/my-orders</a> with your email or reply to this email for quick help.
      </p>

      <p style="margin:0;font-size:14px;">
        Best regards,<br>
        <strong>Team EDU YODHA LLP</strong><br>
        Website: <a href="https://eduyodha.com" style="color:#1e40af;">https://eduyodha.com</a><br>
        Support: <a href="mailto:eduyodha1@gmail.com" style="color:#1e40af;">eduyodha1@gmail.com</a>
      </p>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = [
    `Dear ${params.studentName || 'Student'},`,
    '',
    `We noticed you recently filled out your details for ${params.productName} (Rs.${params.price}) on eduyodha.com, but your payment wasn't completed yet.`,
    '',
    'Your selected study material is ready. Use this direct link to complete your order and unlock instant Google Drive access:',
    buyUrl,
    '',
    'What happens after payment:',
    '- Instant Google Drive view-only access granted automatically to your Gmail.',
    '- Official confirmation email & payment receipt sent right away.',
    '- Access anytime at https://eduyodha.com/my-orders',
    '',
    'Already paid? Visit https://eduyodha.com/my-orders with your email.',
    '',
    'Best regards,',
    'Team EDU YODHA LLP',
    'Website: https://eduyodha.com',
    'Support: eduyodha1@gmail.com',
  ].join('\n');

  return { html, text, subject: `Complete Your ${params.productName} Access — EDU YODHA LLP` };
}

export async function sendPendingProductReminderEmail(params: {
  studentName: string;
  studentEmail: string;
  productId: string;
  productName: string;
  productDescription?: string;
  price: number;
}) {
  const transporter = getTransporter();
  const from = getNotesSenderEmail();
  const { html, text, subject } = buildPendingProductReminderContent(params);

  await transporter.sendMail({
    from: `EDU YODHA LLP <${from}>`,
    replyTo: 'eduyodha1@gmail.com',
    to: params.studentEmail,
    subject,
    text,
    html,
  });
}

export function buildProductLaunchEmailContent(params: {
  studentName?: string;
  productId: string;
  productName: string;
  productDescription?: string;
  price: number;
  imageUrl?: string;
  features?: string;
}) {
  const safeName = escapeHtml(params.studentName || 'Student');
  const safeProduct = escapeHtml(params.productName);
  const safeDesc = escapeHtml(
    params.productDescription || 'Complete curated study materials with instant Google Drive access.'
  );
  const buyUrl = `https://eduyodha.com/notes?product=${encodeURIComponent(params.productId)}`;
  const rawImg = (params.imageUrl || '').trim();
  const hasCustomImage = /^https?:\/\//i.test(rawImg);

  const featureList = (params.features || '')
    .split(/[\r\n,]+/)
    .map((f) => f.trim())
    .filter(Boolean);
  const finalFeatures =
    featureList.length > 0
      ? featureList
      : [
          'Complete organized study materials ready in Google Drive',
          'Instant automatic access immediately after payment',
          'Accessible anytime via My Orders & receipt included',
        ];

  const featuresHtml = finalFeatures
    .map(
      (f) =>
        `<li style="margin:0 0 6px;color:#334155;font-size:14px;">✅ ${escapeHtml(f)}</li>`
    )
    .join('');

  const productVisualHtml = hasCustomImage
    ? `<div style="margin:0 0 18px;text-align:center;">
         <img src="${escapeHtml(rawImg)}" alt="${safeProduct}" style="max-width:100%;width:100%;max-height:240px;object-fit:cover;border-radius:10px;border:1px solid #e2e8f0;display:block;" />
       </div>`
    : `<div style="margin:0 0 18px;background:linear-gradient(135deg,#0f172a 0%,#1e40af 100%);border-radius:10px;padding:20px;text-align:center;">
         <div style="display:inline-block;background:#ffffff;padding:8px 12px;border-radius:12px;margin-bottom:8px;">
           <img src="https://eduyodha.com/eduyodha-logo.jpg" alt="EDU YODHA LLP" width="72" style="display:block;width:72px;height:auto;border:0;" />
         </div>
         <p style="margin:4px 0 0;color:#bfdbfe;font-size:12px;font-weight:700;letter-spacing:0.06em;text-transform:uppercase;">
           New Official Release · EDU YODHA
         </p>
       </div>`;

  const subject = `🚀 New Product Available on EDU YODHA – Don't Miss Out!`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;margin:0;padding:0;color:#1e293b;">
  <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
    <!-- Official EDU YODHA Header -->
    <div style="background:linear-gradient(135deg,#0f172a 0%,#1e40af 100%);padding:24px 28px;text-align:center;">
      <div style="display:inline-block;background:#ffffff;padding:6px 10px;border-radius:10px;margin-bottom:10px;">
        <img src="https://eduyodha.com/eduyodha-logo.jpg" alt="EDU YODHA LLP Official Logo" width="76" style="display:block;width:76px;height:auto;border:0;" />
      </div>
      <div>
        <a href="https://eduyodha.com" style="color:#ffffff;font-size:20px;font-weight:800;text-decoration:none;letter-spacing:0.4px;">EDU YODHA LLP</a>
        <p style="color:#93c5fd;font-size:12px;margin:4px 0 0;">VTU Internship Approved Company · Official Store</p>
      </div>
    </div>

    <!-- Body -->
    <div style="padding:28px;font-size:15px;line-height:1.68;color:#334155;">
      <p style="margin:0 0 12px;">Dear ${safeName},</p>
      <p style="margin:0 0 12px;font-weight:700;color:#0f172a;">We have something new for you!</p>
      <p style="margin:0 0 18px;">A new product has been added to <strong>EDU YODHA</strong>.</p>

      <!-- Dynamic Product Showcase Card -->
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:12px;padding:20px;margin-bottom:22px;">
        ${productVisualHtml}

        <h2 style="margin:0 0 8px;color:#0f172a;font-size:20px;line-height:1.3;">${safeProduct}</h2>
        <p style="margin:0 0 14px;color:#475569;font-size:14px;line-height:1.6;">${safeDesc}</p>

        <ul style="margin:0 0 16px;padding-left:0;list-style:none;">
          ${featuresHtml}
        </ul>

        <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:14px 16px;margin-bottom:16px;text-align:center;">
          <p style="margin:0 0 4px;font-size:12px;color:#1e40af;font-weight:700;text-transform:uppercase;letter-spacing:0.05em;">
            Don&apos;t Miss Out! Get Yours Today.
          </p>
          <p style="margin:0;font-size:24px;font-weight:800;color:#0f172a;">
            Price: ₹${params.price}
          </p>
        </div>

        <div style="text-align:center;">
          <a href="${buyUrl}" style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:14px 32px;border-radius:10px;font-weight:800;font-size:15px;letter-spacing:0.4px;">
            BUY NOW →
          </a>
        </div>
      </div>

      <p style="margin:0 0 12px;font-size:14px;color:#475569;text-align:center;">
        Click the button above to view the product details and complete your purchase.
      </p>
      <p style="margin:0 0 20px;font-size:14px;color:#334155;">
        Stay connected with EDU YODHA for more educational updates and resources.
      </p>

      <p style="margin:0;font-size:14px;">
        Regards,<br>
        <strong>Team EDU YODHA</strong><br>
        Official Website: <a href="https://eduyodha.com" style="color:#1e40af;">https://eduyodha.com</a>
      </p>
    </div>

    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 28px;text-align:center;font-size:12px;color:#64748b;">
      EDU YODHA LLP · <a href="https://eduyodha.com" style="color:#1e40af;text-decoration:none;">https://eduyodha.com</a> · <a href="https://eduyodha.com/my-orders" style="color:#1e40af;text-decoration:none;">My Orders</a>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = [
    `Dear ${params.studentName || 'Student'},`,
    '',
    'We have something new for you!',
    '',
    'A new product has been added to EDU YODHA.',
    '',
    `${params.productName}`,
    `${params.productDescription || 'Complete curated study materials with instant Google Drive access.'}`,
    `Price: ₹${params.price}`,
    '',
    "Don't Miss Out! Get Yours Today.",
    `BUY NOW: ${buyUrl}`,
    '',
    'Click the link above to view the product details and complete your purchase.',
    'Stay connected with EDU YODHA for more educational updates and resources.',
    '',
    'Regards,',
    'Team EDU YODHA',
    'Official Website: https://eduyodha.com',
  ].join('\n');

  return { subject, html, text };
}

export async function sendProductLaunchEmail(params: {
  toEmail: string;
  studentName?: string;
  productId: string;
  productName: string;
  productDescription?: string;
  price: number;
  imageUrl?: string;
  features?: string;
}) {
  const transporter = getTransporter();
  const from = getNotesSenderEmail();
  const { subject, html, text } = buildProductLaunchEmailContent(params);

  await transporter.sendMail({
    from: `EDU YODHA LLP <${from}>`,
    replyTo: 'eduyodha1@gmail.com',
    to: params.toEmail,
    subject,
    text,
    html,
  });
}
