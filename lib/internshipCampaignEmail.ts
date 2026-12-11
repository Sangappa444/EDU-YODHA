import nodemailer from 'nodemailer';

export const CAMPAIGN_KEY = 'vtu-48hr-dec2026';
export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/JXJiVdT0pYmDVgfF4wXS4j';
export const VTU_PORTAL_URL = 'https://vtu.internyet.in';
export const OFFICIAL_LOGO_URL = 'https://eduyodha.com/eduyodha-logo.jpg';
export const CAMPAIGN_SUBJECT =
  'Important: Confirm Your EDU YODHA LLP Internship Offer Within 48 Hours';

export function getCampaignSenderEmail(): string {
  return process.env.CAMPAIGN_FROM_EMAIL || 'eduyodha1@gmail.com';
}

function getCampaignTransporter() {
  // Prefer dedicated Gmail SMTP if configured; otherwise use verified AWS SES SMTP
  if (process.env.CAMPAIGN_SMTP_USER && process.env.CAMPAIGN_SMTP_PASS) {
    return nodemailer.createTransport({
      host: process.env.CAMPAIGN_SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.CAMPAIGN_SMTP_PORT || '587', 10),
      secure: false,
      auth: {
        user: process.env.CAMPAIGN_SMTP_USER,
        pass: process.env.CAMPAIGN_SMTP_PASS,
      },
    });
  }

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
    secure: false,
    auth: { user, pass },
  });
}

export function buildCampaignEmailContent(params: { responseToken: string }) {
  const baseUrl = 'https://eduyodha.com';
  const moreTimeUrl = params.responseToken
    ? `${baseUrl}/internship-response?token=${encodeURIComponent(params.responseToken)}&action=more-time`
    : WHATSAPP_GROUP_URL;
  const declineUrl = params.responseToken
    ? `${baseUrl}/internship-response?token=${encodeURIComponent(params.responseToken)}&action=decline`
    : `${baseUrl}/internship-response`;

  const html = `
<!DOCTYPE html>
<html>
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"></head>
<body style="font-family:Arial,Helvetica,sans-serif;background:#f8fafc;margin:0;padding:0;color:#1e293b;">
  <div style="max-width:620px;margin:28px auto;background:#ffffff;border-radius:14px;overflow:hidden;border:1px solid #e2e8f0;box-shadow:0 4px 20px rgba(15,23,42,0.06);">
    <!-- Official Header with Logo -->
    <div style="background:linear-gradient(135deg,#0f172a 0%,#1e40af 100%);padding:26px 32px;text-align:center;">
      <div style="display:inline-block;background:#ffffff;padding:8px 12px;border-radius:12px;margin-bottom:12px;">
        <img src="${OFFICIAL_LOGO_URL}" alt="EDU YODHA LLP" width="84" style="display:block;width:84px;height:auto;border:0;" />
      </div>
      <div>
        <a href="https://eduyodha.com" style="color:#ffffff;font-size:21px;font-weight:800;text-decoration:none;letter-spacing:0.5px;">EDU YODHA LLP</a>
        <p style="color:#bfdbfe;font-size:13px;margin:6px 0 0;">VTU Internship Offer Confirmation · Official Notice</p>
      </div>
    </div>

    <div style="padding:32px;font-size:15px;line-height:1.7;color:#334155;">
      <p style="margin:0 0 14px;">Dear Student,</p>
      <p style="margin:0 0 14px;font-weight:700;color:#0f172a;">Congratulations!</p>
      <p style="margin:0 0 14px;">
        You have successfully received an internship offer from <strong>EDU YODHA LLP</strong> through the VTU Internship Portal.
      </p>
      <p style="margin:0 0 14px;">
        We noticed that your internship confirmation payment is still pending.
      </p>
      <p style="margin:0 0 20px;">
        We are giving you an additional <strong>48 hours</strong> to confirm your interest.
      </p>

      <!-- Highlighted Official VTU Payment Box -->
      <div style="background:#ecfdf5;border:2px solid #16a34a;border-radius:12px;padding:18px 20px;margin-bottom:16px;">
        <p style="margin:0 0 8px;font-weight:800;color:#14532d;font-size:15px;">
          If you are interested (Official Payment Instructions):
        </p>
        <p style="margin:0 0 12px;font-size:14px;color:#14532d;line-height:1.6;">
          Please accept your offer and complete the required payment <strong>ONLY through the official VTU Internship Portal (<a href="${VTU_PORTAL_URL}" style="color:#15803d;font-weight:700;">vtu.internyet.in</a>)</strong> within <strong>48 hours</strong>.
        </p>
        <div style="background:#ffffff;border:1px dashed #16a34a;border-radius:8px;padding:10px 14px;font-size:13px;color:#166534;font-weight:700;">
          ⚠️ IMPORTANT: Payment MUST be completed ONLY on the official VTU Internship Portal (<a href="${VTU_PORTAL_URL}" style="color:#15803d;">https://vtu.internyet.in</a>). Do NOT make payment to any outside link, third party, or external bank/UPI account.
        </div>
        <div style="margin-top:12px;text-align:center;">
          <a href="${VTU_PORTAL_URL}" style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:11px 22px;border-radius:8px;font-weight:700;font-size:14px;">
            Go to Official VTU Internship Portal →
          </a>
        </div>
      </div>

      <!-- Decline Option -->
      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
        <p style="margin:0 0 6px;font-weight:700;color:#0f172a;">If you are not interested:</p>
        <p style="margin:0 0 10px;font-size:14px;color:#475569;">
          You may voluntarily decline your offer so that another interested student can get this opportunity.
        </p>
        <a href="${declineUrl}" style="display:inline-block;background:#ffffff;color:#475569;border:1px solid #94a3b8;text-decoration:none;padding:8px 16px;border-radius:8px;font-size:13px;font-weight:600;">
          Let Us Know You Want to Decline →
        </a>
      </div>

      <!-- WhatsApp Support & Need More Time -->
      <div style="background:#eff6ff;border:1px solid #bfdbfe;border-radius:10px;padding:20px;margin-bottom:20px;text-align:center;">
        <p style="margin:0 0 8px;font-weight:700;color:#1e3a8a;font-size:15px;">Need more time or have questions?</p>
        <p style="margin:0 0 16px;font-size:14px;color:#334155;">
          If you need additional time or have any doubts regarding the internship, please join our official WhatsApp group and connect directly with our team. We will help you with the next steps.
        </p>
        <a href="${WHATSAPP_GROUP_URL}" style="display:inline-block;background:#16a34a;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-weight:700;font-size:14px;margin:4px;">
          Join Official WhatsApp Group →
        </a>
        <div style="margin-top:10px;">
          <a href="${moreTimeUrl}" style="color:#1e40af;font-size:13px;font-weight:600;text-decoration:underline;">
            Click here to mark &quot;Interested – Needs More Time&quot; &amp; join WhatsApp
          </a>
        </div>
      </div>

      <!-- Important Notice -->
      <div style="background:#fffbeb;border:1px solid #fde68a;border-radius:10px;padding:16px 20px;margin-bottom:20px;">
        <p style="margin:0 0 6px;font-weight:700;color:#92400e;">Important Notice:</p>
        <p style="margin:0;font-size:14px;color:#78350f;">
          If you neither complete the payment nor respond within 48 hours, EDU YODHA LLP may withdraw your offer through the VTU Internship Portal, subject to applicable portal rules. This will help us manage the available internship opportunities for other interested students.
        </p>
      </div>

      <p style="margin:0 0 22px;">Please take action within the given deadline.</p>

      <p style="margin:0;">
        Best regards,<br>
        <strong>Team EDU YODHA LLP</strong><br>
        Website: <a href="https://eduyodha.com" style="color:#1e40af;">https://eduyodha.com</a>
      </p>
    </div>

    <div style="background:#f8fafc;border-top:1px solid #e2e8f0;padding:16px 32px;text-align:center;font-size:12px;color:#64748b;">
      EDU YODHA LLP · Official VTU Internship Portal Partner · <a href="https://eduyodha.com" style="color:#1e40af;text-decoration:none;">https://eduyodha.com</a>
    </div>
  </div>
</body>
</html>
  `.trim();

  const text = [
    'Dear Student,',
    '',
    'Congratulations!',
    '',
    'You have successfully received an internship offer from EDU YODHA LLP through the VTU Internship Portal.',
    '',
    'We noticed that your internship confirmation payment is still pending.',
    '',
    'We are giving you an additional 48 hours to confirm your interest.',
    '',
    'If you are interested (Official Payment Instructions):',
    'Please accept your offer and complete the required payment ONLY through the official VTU Internship Portal (https://vtu.internyet.in) within 48 hours.',
    'IMPORTANT: Payment MUST be done ONLY on the official VTU Internship Portal. Do NOT pay via any external link or third party.',
    '',
    'If you are not interested:',
    'You may voluntarily decline your offer so that another interested student can get this opportunity.',
    `Record decline response: ${declineUrl}`,
    '',
    'Need more time or have questions?',
    'If you need additional time or have any doubts regarding the internship, please join our official WhatsApp group and connect directly with our team. We will help you with the next steps.',
    '',
    `JOIN OUR OFFICIAL WHATSAPP GROUP: ${WHATSAPP_GROUP_URL}`,
    `Request More Time: ${moreTimeUrl}`,
    '',
    'Important Notice:',
    'If you neither complete the payment nor respond within 48 hours, EDU YODHA LLP may withdraw your offer through the VTU Internship Portal, subject to applicable portal rules. This will help us manage the available internship opportunities for other interested students.',
    '',
    'Please take action within the given deadline.',
    '',
    'Best regards,',
    'Team EDU YODHA LLP',
    'Website: https://eduyodha.com',
  ].join('\n');

  return { html, text };
}

export async function sendCampaignEmail(params: {
  toEmail: string;
  responseToken: string;
}): Promise<void> {
  const transporter = getCampaignTransporter();
  const senderEmail = getCampaignSenderEmail();
  const { html, text } = buildCampaignEmailContent({
    responseToken: params.responseToken,
  });

  await transporter.sendMail({
    from: `EDU YODHA LLP <${senderEmail}>`,
    replyTo: senderEmail,
    to: params.toEmail,
    subject: CAMPAIGN_SUBJECT,
    text,
    html,
  });
}
