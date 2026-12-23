import nodemailer, { type Transporter } from 'nodemailer';

export const OFFICIAL_LOGO_URL = 'https://eduyodha.com/eduyodha-logo.jpg';

export interface OfferLetterData {
  studentName: string;
  studentEmail: string;
  usn?: string;
  domain: string;
  offerRef: string;
  offerDate: string;
  startDate: string;
  duration: string;
  mode: string;
  signatoryName: string;
  signatoryTitle: string;
}

function escapeHtml(str: string): string {
  return str
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

export function getOfferSenderEmail(): string {
  return process.env.CAMPAIGN_FROM_EMAIL || process.env.CAMPAIGN_SMTP_USER || 'internship@eduyodha.com';
}

export function getOfferReplyToEmail(): string {
  return process.env.CAMPAIGN_REPLY_TO_EMAIL || getOfferSenderEmail();
}

export function getOfferTransporter() {
  if (process.env.CAMPAIGN_SMTP_USER && process.env.CAMPAIGN_SMTP_PASS) {
    return nodemailer.createTransport({
      pool: true,
      maxConnections: 1,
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
    throw new Error('Missing email SMTP credentials.');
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

export function buildOfferLetterEmail(data: OfferLetterData): {
  subject: string;
  html: string;
  text: string;
} {
  const safeName = escapeHtml(data.studentName.trim() || 'Student');
  const safeDomain = escapeHtml(data.domain.trim() || 'Software Development');
  const safeUsn = escapeHtml((data.usn || '').trim());
  const safeRef = escapeHtml(data.offerRef.trim());
  const safeDate = escapeHtml(data.offerDate.trim());
  const safeStart = escapeHtml(data.startDate.trim());
  const safeDuration = escapeHtml(data.duration.trim());
  const safeMode = escapeHtml(data.mode.trim());
  const safeSigName = escapeHtml(data.signatoryName.trim());
  const safeSigTitle = escapeHtml(data.signatoryTitle.trim());

  const subject = `Official Offer Letter: ${data.domain.trim() || 'Internship'} — EDU YODHA LLP (${data.offerRef.trim()})`;

  const html = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>Internship Offer Letter — EDU YODHA LLP</title>
</head>
<body style="margin:0;padding:28px 12px;background-color:#eef2f6;font-family:'Segoe UI',Arial,Helvetica,sans-serif;color:#1e293b;">
  <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="max-width:680px;margin:0 auto;background-color:#ffffff;border:1px solid #cbd5e1;border-top:6px solid #0f172a;border-radius:6px;overflow:hidden;">
    <!-- Executive Corporate Letterhead -->
    <tr>
      <td style="padding:28px 36px 22px;border-bottom:2px solid #1e40af;background-color:#ffffff;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td width="76" valign="middle">
              <div style="border:1px solid #e2e8f0;border-radius:10px;padding:4px;background:#ffffff;display:inline-block;">
                <img src="${OFFICIAL_LOGO_URL}" alt="EDU YODHA LLP" width="62" height="62" style="display:block;border:0;border-radius:7px;" />
              </div>
            </td>
            <td valign="middle" style="padding-left:14px;">
              <div style="color:#0f172a;font-size:24px;font-weight:800;letter-spacing:0.6px;line-height:1.15;">EDU YODHA LLP</div>
              <div style="color:#1e40af;font-size:11.5px;font-weight:700;letter-spacing:0.08em;text-transform:uppercase;margin-top:4px;">
                Education &amp; Technology · VTU Approved Internship Organization
              </div>
              <div style="color:#64748b;font-size:11.5px;margin-top:3px;">
                Innov8, Prestige Tech Platina, Bengaluru, Karnataka, India · <a href="https://eduyodha.com" target="_blank" rel="noopener noreferrer" style="color:#475569;text-decoration:none;">eduyodha.com</a>
              </div>
            </td>
            <td valign="top" align="right" style="font-size:11px;color:#64748b;line-height:1.5;white-space:nowrap;">
              <div style="background:#f1f5f9;border:1px solid #e2e8f0;border-radius:4px;padding:5px 9px;display:inline-block;">
                <strong style="color:#0f172a;">CONFIDENTIAL</strong><br>
                Official Offer
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Reference & Date Bar -->
    <tr>
      <td style="background-color:#f8fafc;padding:11px 36px;border-bottom:1px solid #e2e8f0;font-size:12px;color:#334155;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%">
          <tr>
            <td align="left"><strong>Ref. No.:</strong> <span style="font-family:Consolas,monospace;color:#0f172a;">${safeRef}</span></td>
            <td align="right"><strong>Date of Issue:</strong> ${safeDate}</td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Formal Document Heading -->
    <tr>
      <td style="padding:30px 36px 8px;text-align:center;">
        <div style="font-size:18px;font-weight:800;color:#0f172a;letter-spacing:0.12em;text-transform:uppercase;">
          Internship Offer Letter
        </div>
        <div style="width:64px;height:3px;background-color:#1e40af;margin:10px auto 0;border-radius:2px;"></div>
      </td>
    </tr>

    <!-- Recipient & Salutation -->
    <tr>
      <td style="padding:20px 36px 0;font-size:14px;line-height:1.7;color:#1e293b;">
        <div style="background:#f8fafc;border-left:3px solid #0f172a;padding:10px 14px;margin-bottom:20px;font-size:13.5px;">
          <strong>To:</strong> ${safeName}${safeUsn ? `<br><strong>USN / ID:</strong> <span style="font-family:Consolas,monospace;">${safeUsn}</span>` : ''}<br>
          <strong>Subject:</strong> Formal Offer of Internship — <strong>${safeDomain}</strong>
        </div>

        <p style="margin:0 0 14px;">Dear <strong>${safeName}</strong>,</p>

        <p style="margin:0 0 14px;">
          On behalf of <strong>EDU YODHA LLP</strong>, it is our pleasure to extend this formal offer of internship following your successful selection and onboarding confirmation through the official <strong>VTU Internship Portal</strong>. We are delighted to welcome you to our organization and look forward to a rewarding learning engagement.
        </p>

        <p style="margin:0 0 10px;font-size:13.5px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.05em;">
          1. Internship Engagement Summary
        </p>

        <!-- Structured Formal Terms Table -->
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="margin:0 0 22px;border:1px solid #cbd5e1;border-collapse:collapse;font-size:13.5px;">
          <tr style="background-color:#f8fafc;">
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;width:40%;">Issuing Organization</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;font-weight:700;">EDU YODHA LLP</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Designation / Domain</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#1e40af;font-weight:700;">Intern — ${safeDomain}</td>
          </tr>
          <tr style="background-color:#f8fafc;">
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Commencement Date</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${safeStart}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Program Duration</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${safeDuration}</td>
          </tr>
          <tr style="background-color:#f8fafc;">
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#475569;font-weight:600;">Mode of Engagement</td>
            <td style="padding:10px 14px;border-bottom:1px solid #e2e8f0;color:#0f172a;">${safeMode}</td>
          </tr>
          <tr>
            <td style="padding:10px 14px;color:#475569;font-weight:600;">Completion Credential</td>
            <td style="padding:10px 14px;color:#0f172a;">Verified Internship Completion Certificate (EDU YODHA LLP)</td>
          </tr>
        </table>

        <p style="margin:0 0 8px;font-size:13.5px;font-weight:700;color:#0f172a;text-transform:uppercase;letter-spacing:0.05em;">
          2. Terms &amp; Code of Conduct
        </p>
        <ol style="margin:0 0 20px;padding-left:20px;font-size:13.5px;color:#334155;line-height:1.72;">
          <li style="margin-bottom:5px;"><strong>Attendance &amp; Deliverables:</strong> You are expected to participate actively in mentorship sessions, project reviews, and submit assigned tasks within the communicated timelines.</li>
          <li style="margin-bottom:5px;"><strong>Academic Integrity &amp; Confidentiality:</strong> All submitted work must be original. Any proprietary material, code, datasets, or internal documentation shared during the internship must be kept strictly confidential.</li>
          <li style="margin-bottom:5px;"><strong>VTU Portal Compliance:</strong> This engagement is aligned with Visvesvaraya Technological University (VTU) internship guidelines. Progress reporting and evaluations will follow the prescribed schedule.</li>
          <li><strong>Certification Eligibility:</strong> The official Internship Completion Certificate will be issued solely upon satisfactory completion of all program milestones and final evaluation by EDU YODHA LLP.</li>
        </ol>

        <p style="margin:0 0 20px;font-size:13.5px;color:#334155;line-height:1.7;">
          Detailed onboarding instructions, project allocation, and session schedules will be communicated to your registered email address prior to commencement. Please retain this letter for your academic and institutional records.
        </p>

        <p style="margin:0 0 24px;font-size:14px;color:#0f172a;">
          We congratulate you once again and wish you a highly productive and enriching internship experience with <strong>EDU YODHA LLP</strong>.
        </p>
      </td>
    </tr>

    <!-- Authorized Signatory & Official Verification Block -->
    <tr>
      <td style="padding:10px 36px 28px;">
        <table role="presentation" cellpadding="0" cellspacing="0" width="100%" style="border-top:1px solid #cbd5e1;padding-top:20px;">
          <tr>
            <td valign="bottom" width="62%">
              <div style="font-size:12.5px;color:#64748b;margin-bottom:14px;">For and on behalf of <strong>EDU YODHA LLP</strong>,</div>
              <div style="border-bottom:1px solid #94a3b8;width:190px;height:1px;margin-bottom:8px;"></div>
              <div style="font-size:15px;font-weight:700;color:#0f172a;">${safeSigName}</div>
              <div style="font-size:12.5px;color:#475569;">${safeSigTitle}</div>
              <div style="font-size:11.5px;color:#64748b;margin-top:3px;">Authorized Signatory · EDU YODHA LLP</div>
            </td>
            <td valign="bottom" align="right" width="38%">
              <div style="display:inline-block;border:1.5px solid #1e40af;border-radius:6px;padding:8px 12px;text-align:center;background:#eff6ff;">
                <div style="font-size:10px;font-weight:700;color:#1e40af;letter-spacing:0.1em;text-transform:uppercase;">Digitally Verified</div>
                <div style="font-size:11.5px;font-weight:800;color:#0f172a;margin-top:2px;">EDU YODHA LLP</div>
                <div style="font-size:10px;color:#475569;margin-top:2px;">${safeDate}</div>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>

    <!-- Corporate Footer -->
    <tr>
      <td style="background-color:#0f172a;padding:14px 36px;text-align:center;font-size:11px;color:#cbd5e1;line-height:1.6;">
        <strong style="color:#ffffff;">EDU YODHA LLP</strong> · Innov8, Prestige Tech Platina, Bengaluru, Karnataka, India<br>
        <a href="https://eduyodha.com" target="_blank" rel="noopener noreferrer" style="color:#93c5fd;text-decoration:none;">https://eduyodha.com</a> &nbsp;|&nbsp; <a href="mailto:internship@eduyodha.com" style="color:#93c5fd;text-decoration:none;">internship@eduyodha.com</a> &nbsp;|&nbsp; Ref: ${safeRef}
      </td>
    </tr>
  </table>
  <div style="max-width:680px;margin:10px auto 0;text-align:center;font-size:10.5px;color:#64748b;">
    This is an electronically generated official offer letter issued by EDU YODHA LLP and does not require a physical signature.
  </div>
</body>
</html>`.trim();

  const text = [
    'EDU YODHA LLP — OFFICIAL INTERNSHIP OFFER LETTER',
    'Education & Technology · VTU Approved Internship Organization',
    `Ref. No.: ${data.offerRef} | Date of Issue: ${data.offerDate}`,
    '',
    `To: ${data.studentName}${data.usn ? ` (USN: ${data.usn})` : ''}`,
    `Subject: Formal Offer of Internship — ${data.domain}`,
    '',
    `Dear ${data.studentName},`,
    '',
    'On behalf of EDU YODHA LLP, it is our pleasure to extend this formal offer of internship following your successful selection and onboarding confirmation through the official VTU Internship Portal.',
    '',
    '1. INTERNSHIP ENGAGEMENT SUMMARY',
    `- Issuing Organization: EDU YODHA LLP`,
    `- Designation / Domain: Intern — ${data.domain}`,
    `- Commencement Date: ${data.startDate}`,
    `- Program Duration: ${data.duration}`,
    `- Mode of Engagement: ${data.mode}`,
    '- Completion Credential: Verified Internship Completion Certificate (EDU YODHA LLP)',
    '',
    '2. TERMS & CODE OF CONDUCT',
    '1) Attendance & Deliverables: Attend scheduled sessions and complete assigned deliverables on time.',
    '2) Academic Integrity & Confidentiality: All work must be original and internal materials kept confidential.',
    '3) VTU Portal Compliance: Aligned with VTU internship guidelines and evaluation schedules.',
    '4) Certification Eligibility: Issued solely upon satisfactory completion of all program milestones.',
    '',
    'For and on behalf of EDU YODHA LLP,',
    `${data.signatoryName}`,
    `${data.signatoryTitle}`,
    'Authorized Signatory',
    'https://eduyodha.com | internship@eduyodha.com',
  ].join('\n');

  return { subject, html, text };
}

export async function sendOfferLetterEmail(
  data: OfferLetterData,
  transporter?: Transporter
): Promise<void> {
  const owns = !transporter;
  const tx = transporter ?? getOfferTransporter();
  const from = getOfferSenderEmail();
  const replyTo = getOfferReplyToEmail();
  const { subject, html, text } = buildOfferLetterEmail(data);

  try {
    await tx.sendMail({
      from: `EDU YODHA LLP <${from}>`,
      replyTo,
      to: data.studentEmail,
      subject,
      text,
      html,
    });
  } finally {
    if (owns) tx.close();
  }
}
