/**
 * Email service — sends password reset and booking confirmation emails.
 *
 * Configure SMTP in .env:
 *   SMTP_HOST=smtp.mailgun.org (or smtp.sendgrid.net, smtp.gmail.com, etc.)
 *   SMTP_PORT=587
 *   SMTP_USER=your_smtp_username
 *   SMTP_PASS=your_smtp_password
 *   SMTP_FROM=noreply@yourdomain.com
 *
 * If no SMTP credentials are configured, emails are silently skipped.
 */
const nodemailer = require('nodemailer');
const logger = require('../utils/logger');

const smtpHost = process.env.SMTP_HOST || '';
const smtpPort = Number(process.env.SMTP_PORT) || 587;
const smtpUser = process.env.SMTP_USER || '';
const smtpPass = process.env.SMTP_PASS || '';
const smtpFrom = process.env.SMTP_FROM || 'noreply@airpeace.local';

const transporter = smtpHost && smtpUser && smtpPass
  ? nodemailer.createTransport({
      host: smtpHost,
      port: smtpPort,
      secure: smtpPort === 465,
      auth: { user: smtpUser, pass: smtpPass },
    })
  : null;

if (!transporter) {
  logger.warn('No SMTP credentials — emails will be skipped. Set SMTP_HOST, SMTP_USER, SMTP_PASS in .env to enable.');
}

/** Send a password reset email. */
async function sendPasswordResetEmail({ to, token, name }) {
  if (!transporter) {
    logger.debug('SMTP not configured — skipping reset email to', to);
    return { skipped: true, token }; // return token for dev testing
  }

  const resetUrl = `${process.env.FRONTEND_URL || 'http://localhost:3000'}/reset-password?token=${token}`;

  const mailOptions = {
    from: smtpFrom,
    to,
    subject: 'Reset your Airpeace password',
    html: `
      <div style="font-family: sans-serif; max-width: 600px; margin: 0 auto; padding: 20px;">
        <h2 style="color: #004296;">🔐 Reset Your Password</h2>
        <p>Hello ${name || 'there'},</p>
        <p>You requested a password reset for your Airpeace account.</p>
        <p>
          <a href="${resetUrl}" style="background: #004296; color: #fff; padding: 12px 24px; text-decoration: none; border-radius: 6px; display: inline-block;">
            Reset Password
          </a>
        </p>
        <p>This link expires in 1 hour. If you didn't request this, you can safely ignore this email.</p>
        <p style="color: #6a6a6a; font-size: 0.9em;">Thank you for flying with Airpeace.</p>
      </div>
    `,
  };

  try {
    const info = await transporter.sendMail(mailOptions);
    logger.info(`Password reset email sent to ${to}: ${info.messageId}`);
    return { sent: true, messageId: info.messageId };
  } catch (err) {
    logger.error(`Failed to send reset email to ${to}: ${err.message}`);
    return { sent: false, error: err.message };
  }
}

module.exports = { sendPasswordResetEmail };
