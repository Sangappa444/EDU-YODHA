// Test AWS SES email sending
// Run: node scripts/test-ses-email.mjs

import nodemailer from 'nodemailer';

const transporter = nodemailer.createTransport({
  host: 'email-smtp.ap-south-1.amazonaws.com',
  port: 587,
  secure: false,
  auth: {
    user: 'AKIA3XRS4C4VNHSC2ACP',
    pass: 'BEpAu7BrB954bSInGU9BRW9JKzL44IiHXX6BrRoaAm5o',
  },
});

try {
  const info = await transporter.sendMail({
    from: 'EDU YODHA <sangappaa92@gmail.com>',
    to: 'sangappaa92@gmail.com',
    subject: '✅ AWS SES Test - EDU YODHA Email Working!',
    html: '<h1>AWS SES is working!</h1><p>EDU YODHA email system is now powered by Amazon SES.</p>',
  });
  console.log('✅ Email sent successfully!');
  console.log('Message ID:', info.messageId);
} catch (err) {
  console.error('❌ Email failed:', err.message);
}
