import { Resend } from 'resend';
import { query } from './db';

export async function sendOrderNotification(params: {
  orderId: string;
  recipientEmail: string;
  eventType:
    | 'ORDER_CONFIRMED'
    | 'PROOF_READY'
    | 'PROOF_APPROVED'
    | 'CHANGES_REQUESTED'
    | 'STATUS_UPDATED'
    | 'ORDER_COMPLETED';
  subject: string;
  htmlBody: string;
}): Promise<void> {
  let status = 'LOGGED_SANDBOX';
  const apiKey = process.env.RESEND_API_KEY;

  if (apiKey && apiKey.trim().length > 0) {
    try {
      const resend = new Resend(apiKey);
      await resend.emails.send({
        from:
          process.env.EMAIL_FROM || 'Pressline Print <orders@pressline.print>',
        to: params.recipientEmail,
        subject: params.subject,
        html: params.htmlBody,
      });
      status = 'SENT';
    } catch (err) {
      console.error('Resend email error:', err);
      status = 'FAILED_FALLBACK_LOGGED';
    }
  }

  try {
    await query(
      `INSERT INTO notification_logs (order_id, recipient_email, event_type, subject, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [params.orderId, params.recipientEmail, params.eventType, params.subject, status]
    );
  } catch (err) {
    console.error('Failed to write notification_logs:', err);
  }
}

