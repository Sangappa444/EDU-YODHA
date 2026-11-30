/**
 * Fast2SMS SMS delivery for EDU YODHA
 * Required env var: FAST2SMS_API_KEY
 * Get your key at: https://www.fast2sms.com/dashboard/dev-api
 * Cost: ~₹0.10 per SMS
 */

export async function sendSMSDelivery(params: {
  mobileNumber: string;
  studentName: string;
  productName: string;
  driveFolderUrl: string;
  razorpayPaymentId: string;
}) {
  const apiKey = process.env.FAST2SMS_API_KEY;
  if (!apiKey) {
    console.warn('[Fast2SMS] FAST2SMS_API_KEY not set — skipping SMS.');
    return { success: false, reason: 'API key not configured' };
  }

  // Clean mobile number — remove +91, spaces, dashes
  const mobile = params.mobileNumber.replace(/\D/g, '').replace(/^91/, '').slice(-10);
  if (mobile.length !== 10) {
    console.warn('[Fast2SMS] Invalid mobile number:', params.mobileNumber);
    return { success: false, reason: 'Invalid mobile number' };
  }

  // Shorten message to fit 160 chars SMS limit
  const message =
    `EDU YODHA: Hi ${params.studentName.split(' ')[0]}! Your ${params.productName} notes are ready. ` +
    `Access here: ${params.driveFolderUrl} | Payment ID: ${params.razorpayPaymentId} | Support: eduyodha1@gmail.com`;

  try {
    const response = await fetch('https://www.fast2sms.com/dev/bulkV2', {
      method: 'POST',
      headers: {
        authorization: apiKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        route: 'q',           // Quick SMS route (transactional)
        message,
        language: 'english',
        flash: 0,
        numbers: mobile,
      }),
    });

    const data = await response.json() as { return: boolean; message?: string[]; request_id?: string };
    if (data.return) {
      console.log('[Fast2SMS] SMS sent successfully to', mobile, '| request_id:', data.request_id);
      return { success: true, requestId: data.request_id };
    } else {
      console.error('[Fast2SMS] Failed:', data.message);
      return { success: false, reason: data.message?.join(', ') };
    }
  } catch (err) {
    console.error('[Fast2SMS] Error:', err);
    return { success: false, reason: String(err) };
  }
}
