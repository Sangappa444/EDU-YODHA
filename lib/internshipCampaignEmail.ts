import nodemailer, { type Transporter } from 'nodemailer';

export const CAMPAIGN_KEY = 'vtu-eod-5pm-23dec2026';
export const PREVIOUS_CAMPAIGN_KEY = 'vtu-48hr-dec2026';

export const CAMPAIGN_OPTIONS = [
  {
    key: CAMPAIGN_KEY,
    label: 'VTU Portal Payment — 5:00 PM Today (23 Dec 2026)',
  },
  {
    key: PREVIOUS_CAMPAIGN_KEY,
    label: 'Previous: VTU 48-Hour Notice (Dec 2026)',
  },
] as const;

export const WHATSAPP_GROUP_URL = 'https://chat.whatsapp.com/JXJiVdT0pYmDVgfF4wXS4j';
export const VTU_PORTAL_URL = 'https://vtu.internyet.in';
export const OFFICIAL_LOGO_URL = 'https://eduyodha.com/eduyodha-logo.jpg';
export const CAMPAIGN_NOTICE_DATE = '23 December 2026';
export const CAMPAIGN_SUBJECT =
  'VTU Internship Application Update — EDU YODHA LLP (23 December 2026)';

export function getCampaignSenderEmail(): string {
  return (
    process.env.CAMPAIGN_FROM_EMAIL ||
    process.env.CAMPAIGN_SMTP_USER ||
    'internship@eduyodha.com'
  );
}

export function getCampaignReplyToEmail(): string {
  return (
    process.env.CAMPAIGN_REPLY_TO_EMAIL ||
    getCampaignSenderEmail()
  );
}

export function isUsingCustomSmtp(): boolean {
  return Boolean(process.env.CAMPAIGN_SMTP_USER && process.env.CAMPAIGN_SMTP_PASS);
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getCampaignSubject(campaignKey: string = CAMPAIGN_KEY): string {
  if (campaignKey === PREVIOUS_CAMPAIGN_KEY) {
    return 'EDU YODHA LLP VTU Internship Offer Confirmation (48-Hour Notice)';
  }
  return CAMPAIGN_SUBJECT;
}

function getCampaignTransporter() {
  // Prefer Google Workspace / Gmail SMTP when configured for Primary Inbox delivery
  if (process.env.CAMPAIGN_SMTP_USER && process.env.CAMPAIGN_SMTP_PASS) {
    return nodemailer.createTransport({
      pool: true,
      maxConnections: 1,
      maxMessages: 150,
      host: process.env.CAMPAIGN_SMTP_HOST || 'smtp.gmail.com',
      port: parseInt(process.env.CAMPAIGN_SMTP_PORT || '587', 10),
      secure: process.env.CAMPAIGN_SMTP_PORT === '465',
      auth: {
        user: process.env.CAMPAIGN_SMTP_USER.trim(),
        pass: process.env.CAMPAIGN_SMTP_PASS.replace(/\s+/g, ''),
      },
    });
  }

  const host = process.env.AWS_SES_SMTP_HOST || 'email-smtp.ap-south-1.amazonaws.com';
  const port = parseInt(process.env.AWS_SES_SMTP_PORT || '587', 10);
  const user = process.env.AWS_SES_SMTP_USER;
  const pass = process.env.AWS_SES_SMTP_PASS;

  if (!user || !pass) {
    throw new Error('Missing CAMPAIGN_SMTP_USER/PASS or AWS_SES_SMTP_USER/PASS env vars.');
  }

  return nodemailer.createTransport({
    pool: true,
    maxConnections: 2,
    host,
    port,
    secure: false,
    auth: { user, pass },
  });
}

export function buildCampaignEmailContent(params: {
  responseToken: string;
  studentName?: string;
  campaignKey?: string;
}) {
  const baseUrl = 'https://eduyodha.com';
  const moreTimeUrl = params.responseToken
    ? `${baseUrl}/internship-response?token=${encodeURIComponent(params.responseToken)}&action=more-time`
    : `${baseUrl}/internship-response`;
  const declineUrl = params.responseToken
    ? `${baseUrl}/internship-response?token=${encodeURIComponent(params.responseToken)}&action=decline`
    : `${baseUrl}/internship-response`;

  const cleanName = (params.studentName || '').trim();
  const greetingName = cleanName ? escapeHtml(cleanName) : 'Applicant';
  const plainGreeting = cleanName || 'Applicant';

  const isLegacy48Hr = params.campaignKey === PREVIOUS_CAMPAIGN_KEY;
  const noticeDate = CAMPAIGN_NOTICE_DATE;

  const deadlineLine = isLegacy48Hr
    ? 'within 48 hours'
    : `by 5:00 PM IST today (${noticeDate})`;

  const profileOutcomeLine = isLegacy48Hr
    ? 'If the portal confirmation is not completed within 48 hours, your offer may be withdrawn on the VTU Internship Portal so the seat can be offered to another student.'
    : `Please note that profiles with incomplete portal confirmation after 5:00 PM IST today (${noticeDate}) will be marked as declined/rejected on the VTU Internship Portal so that remaining internship slots can be allocated to other waiting applicants.`;

  const html = `
<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
</head>
<body style="margin:0;padding:24px 12px;background-color:#f4f6f9;font-family:Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:600px;margin:0 auto;background-color:#ffffff;border:1px solid #e2e8f0;border-radius:8px;overflow:hidden;">
    <!-- Official Corporate Letterhead -->
    <tr>
      <td style="padding:20px 28px;border-bottom:2px solid #1e40af;background-color:#ffffff;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td width="64" valign="middle">
              <img src="${OFFICIAL_LOGO_URL}" alt="EDU YODHA LLP" width="52" height="52" style="display:block;border-radius:8px;border:1px solid #e2e8f0;" />
            </td>
            <td valign="middle" style="padding-left:12px;">
              <div style="font-size:18px;font-weight:700;color:#0f172a;letter-spacing:0.3px;">EDU YODHA LLP</div>
              <div style="font-size:12px;color:#475569;margin-top:2px;">VTU Internship Program · Official Application Update</div>
            </td>
            <td valign="middle" align="right" style="font-size:12px;color:#64748b;white-space:nowrap;">
              Date: ${noticeDate}
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Letter Body -->
    <tr>
      <td style="padding:28px;font-size:14.5px;line-height:1.7;color:#1e293b;">
        <p style="margin:0 0 14px;">Dear ${greetingName},</p>

        <p style="margin:0 0 14px;">
          Thank you for applying for the internship program with <strong>EDU YODHA LLP</strong> through the official VTU Internship Portal.
        </p>

        <p style="margin:0 0 14px;">
          Our records as of <strong>${noticeDate}</strong> indicate that your confirmation and fee procedure on the VTU Internship Portal is currently pending. To confirm your seat, please complete the procedure exclusively on the official VTU Internship Portal ${deadlineLine}.
        </p>

        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:18px 0;background-color:#f8fafc;border:1px solid #cbd5e1;border-left:4px solid #1e40af;border-radius:6px;">
          <tr>
            <td style="padding:16px 18px;">
              <div style="font-weight:700;color:#0f172a;font-size:14.5px;margin-bottom:8px;">
                VTU Portal Confirmation Procedure
              </div>
              <ol style="margin:0 0 12px;padding-left:18px;color:#334155;font-size:13.5px;line-height:1.65;">
                <li>Visit the official VTU Internship Portal: <a href="${VTU_PORTAL_URL}" target="_blank" rel="noopener noreferrer" style="color:#1e40af;font-weight:600;">https://vtu.internyet.in</a></li>
                <li>Open your EDU YODHA LLP internship application and complete the portal fee procedure directly on the VTU portal ${deadlineLine}.</li>
                <li>Please use only the official VTU Internship Portal (do not pay through any external links).</li>
              </ol>
              <a href="${VTU_PORTAL_URL}" target="_blank" rel="noopener noreferrer" style="display:inline-block;background-color:#1e40af;color:#ffffff;text-decoration:none;padding:10px 18px;border-radius:5px;font-size:13.5px;font-weight:600;">
                Go to VTU Internship Portal
              </a>
            </td>
          </tr>
        </table>

        <p style="margin:0 0 14px;color:#334155;">
          ${profileOutcomeLine}
        </p>

        <p style="margin:0 0 14px;font-size:13.5px;color:#475569;">
          Need more time or not planning to join? You can update your status here:
          <a href="${moreTimeUrl}" target="_blank" rel="noopener noreferrer" style="color:#1e40af;font-weight:600;">Request More Time</a>
          &nbsp;|&nbsp;
          <a href="${declineUrl}" target="_blank" rel="noopener noreferrer" style="color:#475569;font-weight:600;">Decline Application</a>
        </p>

        <p style="margin:0 0 20px;font-size:13.5px;color:#64748b;">
          If you have already completed the portal procedure on vtu.internyet.in, please disregard this update.
        </p>

        <p style="margin:0;font-size:14px;color:#0f172a;">
          Sincerely,<br>
          <strong>Internship Coordination Team</strong><br>
          EDU YODHA LLP<br>
          Website: <a href="https://eduyodha.com" target="_blank" rel="noopener noreferrer" style="color:#1e40af;text-decoration:none;">eduyodha.com</a> · Support: <a href="mailto:eduyodha1@gmail.com" style="color:#1e40af;text-decoration:none;">eduyodha1@gmail.com</a>
        </p>
      </td>
    </tr>
  </table>
</body>
</html>
  `.trim();

  const text = [
    `EDU YODHA LLP — VTU Internship Application Update (${noticeDate})`,
    '',
    `Dear ${plainGreeting},`,
    '',
    'Thank you for applying for the internship program with EDU YODHA LLP through the official VTU Internship Portal.',
    '',
    `Our records as of ${noticeDate} indicate that your confirmation and fee procedure on the VTU Internship Portal is currently pending. To confirm your seat, please complete the procedure exclusively on the official VTU Internship Portal ${deadlineLine}.`,
    '',
    'VTU Portal Confirmation Procedure:',
    '1. Visit the official VTU Internship Portal: https://vtu.internyet.in',
    `2. Open your EDU YODHA LLP internship application and complete the portal fee procedure directly on the VTU portal ${deadlineLine}.`,
    '3. Please use only the official VTU Internship Portal (do not pay through any external links).',
    '',
    profileOutcomeLine,
    '',
    'Update your status:',
    `- Request More Time: ${moreTimeUrl}`,
    `- Decline Application: ${declineUrl}`,
    '',
    'If you have already completed the portal procedure on vtu.internyet.in, please disregard this update.',
    '',
    'Sincerely,',
    'Internship Coordination Team',
    'EDU YODHA LLP',
    'https://eduyodha.com | eduyodha1@gmail.com',
  ].join('\n');

  return { html, text };
}

export async function sendCampaignEmail(params: {
  toEmail: string;
  responseToken: string;
  studentName?: string;
  campaignKey?: string;
  transporter?: Transporter;
}): Promise<void> {
  const ownsTransporter = !params.transporter;
  const transporter = params.transporter ?? getCampaignTransporter();
  const senderEmail = getCampaignSenderEmail();
  const replyToEmail = getCampaignReplyToEmail();
  const campaignKey = params.campaignKey || CAMPAIGN_KEY;
  const subject = getCampaignSubject(campaignKey);
  const { html, text } = buildCampaignEmailContent({
    responseToken: params.responseToken,
    studentName: params.studentName,
    campaignKey,
  });

  try {
    await transporter.sendMail({
      from: `EDU YODHA LLP <${senderEmail}>`,
      replyTo: replyToEmail,
      to: params.toEmail,
      subject,
      text,
      html,
    });
  } finally {
    if (ownsTransporter) {
      transporter.close();
    }
  }
}

export { getCampaignTransporter };
