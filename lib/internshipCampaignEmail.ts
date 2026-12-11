import nodemailer from 'nodemailer';

export const CAMPAIGN_KEY = 'vtu-48hr-dec2026';
export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/JXJiVdT0pYmDVgfF4wXS4j';
export const VTU_PORTAL_URL = 'https://vtu.internyet.in';
export const OFFICIAL_LOGO_URL = 'https://eduyodha.com/eduyodha-logo.jpg';
export const CAMPAIGN_SUBJECT =
  'EDU YODHA LLP VTU Internship Offer Confirmation (48-Hour Notice)';

export function getCampaignSenderEmail(): string {
  return process.env.CAMPAIGN_FROM_EMAIL || 'internship@eduyodha.com';
}

export function getCampaignReplyToEmail(): string {
  return process.env.CAMPAIGN_REPLY_TO_EMAIL || 'eduyodha1@gmail.com';
}

function getCampaignTransporter() {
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
  <div style="max-width:600px;margin:24px auto;background:#ffffff;border-radius:12px;overflow:hidden;border:1px solid #e2e8f0;">
    <!-- Official Header with Logo -->
    <div style="background:#0f172a;padding:22px 28px;text-align:center;">
      <div style="display:inline-block;background:#ffffff;padding:6px 10px;border-radius:10px;margin-bottom:10px;">
        <img src="${OFFICIAL_LOGO_URL}" alt="EDU YODHA LLP" width="76" style="display:block;width:76px;height:auto;border:0;" />
      </div>
      <div>
        <a href="https://eduyodha.com" style="color:#ffffff;font-size:20px;font-weight:700;text-decoration:none;letter-spacing:0.4px;">EDU YODHA LLP</a>
        <p style="color:#cbd5e1;font-size:12px;margin:4px 0 0;">VTU Internship Offer Confirmation</p>
      </div>
    </div>

    <div style="padding:28px;font-size:15px;line-height:1.68;color:#334155;">
      <p style="margin:0 0 14px;">Dear Student,</p>
      <p style="margin:0 0 14px;">Congratulations!</p>
      <p style="margin:0 0 14px;">
        You have received an internship offer from <strong>EDU YODHA LLP</strong> through the official VTU Internship Portal.
      </p>
      <p style="margin:0 0 14px;">
        We noticed that your internship confirmation payment is still pending, so we are giving you an additional <strong>48 hours</strong> to confirm your interest.
      </p>

      <!-- Highlighted Official VTU Payment Section -->
      <div style="background:#f0f9ff;border-left:4px solid #1e40af;border-radius:8px;padding:16px 18px;margin:18px 0;">
        <p style="margin:0 0 6px;font-weight:700;color:#0f172a;font-size:15px;">
          If you are interested (Official VTU Portal Payment Only):
        </p>
        <p style="margin:0 0 10px;font-size:14px;color:#1e293b;">
          Please accept your offer and complete the payment <strong>exclusively on the official VTU Internship Portal (<a href="${VTU_PORTAL_URL}" style="color:#1e40af;font-weight:700;">https://vtu.internyet.in</a>)</strong> within 48 hours.
        </p>
        <p style="margin:0 0 12px;font-size:13px;color:#334155;">
          Note: Payment must be completed only through the official VTU Internship Portal. Do not make payments through any outside links or third parties.
        </p>
        <a href="${VTU_PORTAL_URL}" style="display:inline-block;background:#1e40af;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;font-size:14px;">
          Open Official VTU Internship Portal
        </a>
      </div>

      <p style="margin:0 0 8px;"><strong>If you are not interested:</strong></p>
      <p style="margin:0 0 14px;font-size:14px;">
        You may voluntarily decline your offer so that another interested student can receive this slot:
        <a href="${declineUrl}" style="color:#1e40af;font-weight:600;">Record decline response</a>.
      </p>

      <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:8px;padding:16px 18px;margin:18px 0;">
        <p style="margin:0 0 6px;font-weight:700;color:#0f172a;">Need more time or have questions?</p>
        <p style="margin:0 0 12px;font-size:14px;color:#334155;">
          If you need additional time or have doubts regarding the internship, please join our official WhatsApp group and connect directly with our team:
        </p>
        <p style="margin:0 0 8px;">
          <a href="${WHATSAPP_GROUP_URL}" style="display:inline-block;background:#15803d;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:6px;font-weight:700;font-size:14px;">
            Join Official WhatsApp Group
          </a>
        </p>
        <p style="margin:0;font-size:13px;">
          Or let us know here: <a href="${moreTimeUrl}" style="color:#1e40af;font-weight:600;">Mark Interested – Need More Time</a>
        </p>
      </div>

      <p style="margin:0 0 8px;"><strong>Important Notice:</strong></p>
      <p style="margin:0 0 16px;font-size:14px;color:#475569;">
        If you neither complete the payment on the VTU portal nor respond within 48 hours, EDU YODHA LLP may withdraw your offer through the VTU Internship Portal, subject to applicable portal rules, to allocate the slot to another waiting student.
      </p>

      <p style="margin:0 0 18px;">Please take action within the given deadline.</p>

      <p style="margin:0;font-size:14px;">
        Best regards,<br>
        <strong>Team EDU YODHA LLP</strong><br>
        Website: <a href="https://eduyodha.com" style="color:#1e40af;">https://eduyodha.com</a><br>
        Contact: <a href="mailto:eduyodha1@gmail.com" style="color:#1e40af;">eduyodha1@gmail.com</a>
      </p>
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
    'You have received an internship offer from EDU YODHA LLP through the official VTU Internship Portal.',
    '',
    'We noticed that your internship confirmation payment is still pending, so we are giving you an additional 48 hours to confirm your interest.',
    '',
    'If you are interested (Official VTU Portal Payment Only):',
    'Please accept your offer and complete the payment exclusively on the official VTU Internship Portal (https://vtu.internyet.in) within 48 hours.',
    'Note: Payment must be completed only through the official VTU Internship Portal. Do not make payments through any outside links or third parties.',
    '',
    'If you are not interested:',
    'You may voluntarily decline your offer so that another interested student can receive this slot:',
    declineUrl,
    '',
    'Need more time or have questions?',
    'If you need additional time or have doubts regarding the internship, please join our official WhatsApp group and connect directly with our team:',
    `Official WhatsApp Group: ${WHATSAPP_GROUP_URL}`,
    `Mark Interested – Need More Time: ${moreTimeUrl}`,
    '',
    'Important Notice:',
    'If you neither complete the payment on the VTU portal nor respond within 48 hours, EDU YODHA LLP may withdraw your offer through the VTU Internship Portal, subject to applicable portal rules, to allocate the slot to another waiting student.',
    '',
    'Please take action within the given deadline.',
    '',
    'Best regards,',
    'Team EDU YODHA LLP',
    'Website: https://eduyodha.com',
    'Contact: eduyodha1@gmail.com',
  ].join('\n');

  return { html, text };
}

export async function sendCampaignEmail(params: {
  toEmail: string;
  responseToken: string;
}): Promise<void> {
  const transporter = getCampaignTransporter();
  const senderEmail = getCampaignSenderEmail();
  const replyToEmail = getCampaignReplyToEmail();
  const { html, text } = buildCampaignEmailContent({
    responseToken: params.responseToken,
  });

  await transporter.sendMail({
    from: `EDU YODHA LLP <${senderEmail}>`,
    replyTo: replyToEmail,
    to: params.toEmail,
    subject: CAMPAIGN_SUBJECT,
    text,
    html,
  });
}
