import { query } from './db';

function parseSender(): { name: string; email: string } {
  const raw =
    process.env.EMAIL_FROM || 'Pressline <nakulsejwaroffice@gmail.com>';
  const match = raw.match(/^(.+?)\s*<([^>]+)>$/);
  if (match) {
    return { name: match[1].trim(), email: match[2].trim() };
  }
  return { name: 'Pressline', email: raw.trim() };
}

export function getAppBaseUrl(): string {
  const url = process.env.NEXT_PUBLIC_APP_URL || 'https://pressline-w2p.vercel.app';
  return url.replace(/\/+$/, '');
}

/**
 * Generates a responsive, Gmail/Outlook-compatible Pressline HTML email
 * featuring the Pressline PNG logo and clean Boutique-Industrial styling.
 */
export function buildPresslineEmailHtml(params: {
  badge: string;
  title: string;
  bodyHtml: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
  footerNote?: string;
}): string {
  const baseUrl = getAppBaseUrl();
  const logoUrl = `${baseUrl}/pressline-logo.png`;

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${params.title}</title>
</head>
<body style="margin:0;padding:0;background-color:#F7F6F2;font-family:-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;color:#141619;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#F7F6F2;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:580px;background-color:#FFFFFF;border:1px solid #E2E4E8;border-radius:12px;overflow:hidden;">
          <!-- Header -->
          <tr>
            <td style="padding:22px 28px;border-bottom:1px solid #E2E4E8;background-color:#FFFFFF;">
              <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;">
                    <table role="presentation" cellspacing="0" cellpadding="0">
                      <tr>
                        <td style="vertical-align:middle;padding-right:10px;">
                          <img src="${logoUrl}" width="36" height="36" alt="Pressline" style="display:block;border-radius:6px;" />
                        </td>
                        <td style="vertical-align:middle;">
                          <div style="font-size:16px;font-weight:800;letter-spacing:-0.02em;color:#141619;line-height:1.1;">PRESSLINE</div>
                          <div style="font-size:10px;font-family:monospace;letter-spacing:0.08em;color:#6B7280;text-transform:uppercase;">Print &amp; Fabrication · 6 Divisions</div>
                        </td>
                      </tr>
                    </table>
                  </td>
                  <td align="right" style="vertical-align:middle;">
                    <span style="display:inline-block;padding:4px 10px;border-radius:6px;background-color:#F7F6F2;border:1px solid #E2E4E8;font-family:monospace;font-size:10px;font-weight:700;color:#1F4E43;text-transform:uppercase;">
                      ${params.badge}
                    </span>
                  </td>
                </tr>
              </table>
            </td>
          </tr>

          <!-- Body -->
          <tr>
            <td style="padding:28px;">
              <h1 style="margin:0 0 14px 0;font-size:22px;font-weight:700;letter-spacing:-0.02em;color:#141619;line-height:1.25;">
                ${params.title}
              </h1>
              <div style="font-size:14px;line-height:1.6;color:#374151;">
                ${params.bodyHtml}
              </div>

              ${
                params.ctaLabel && params.ctaUrl
                  ? `<div style="margin-top:24px;">
                      <a href="${params.ctaUrl}" style="display:inline-block;padding:12px 22px;background-color:#D95D39;color:#FFFFFF;text-decoration:none;font-size:13px;font-weight:700;border-radius:8px;">
                        ${params.ctaLabel} &rarr;
                      </a>
                      ${
                        params.secondaryLabel && params.secondaryUrl
                          ? `<a href="${params.secondaryUrl}" style="display:inline-block;margin-left:10px;padding:11px 18px;background-color:#F7F6F2;border:1px solid #E2E4E8;color:#141619;text-decoration:none;font-size:13px;font-weight:600;border-radius:8px;">
                              ${params.secondaryLabel}
                            </a>`
                          : ''
                      }
                    </div>`
                  : ''
              }
            </td>
          </tr>

          <!-- Footer -->
          <tr>
            <td style="padding:18px 28px;background-color:#F7F6F2;border-top:1px solid #E2E4E8;font-size:11px;color:#6B7280;line-height:1.5;">
              <div>${params.footerNote || 'Pressline Printworks · Automated Order & Proof Notification'}</div>
              <div style="margin-top:4px;font-family:monospace;font-size:10px;">
                <a href="${baseUrl}/dashboard" style="color:#D95D39;text-decoration:none;">Customer Portal</a> &nbsp;|&nbsp;
                <a href="${baseUrl}" style="color:#141619;text-decoration:none;">pressline-w2p.vercel.app</a>
              </div>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}

async function sendViaBrevo(params: {
  toEmail: string;
  toName?: string;
  subject: string;
  htmlContent: string;
}): Promise<string> {
  const apiKey = process.env.BREVO_API_KEY;
  if (!apiKey || !apiKey.trim()) {
    return 'LOGGED_SANDBOX';
  }

  const sender = parseSender();
  try {
    const res = await fetch('https://api.brevo.com/v3/smtp/email', {
      method: 'POST',
      headers: {
        accept: 'application/json',
        'content-type': 'application/json',
        'api-key': apiKey.trim(),
      },
      body: JSON.stringify({
        sender,
        to: [{ email: params.toEmail, name: params.toName || params.toEmail }],
        subject: params.subject,
        htmlContent: params.htmlContent,
      }),
    });

    if (!res.ok) {
      const errText = await res.text();
      console.error('Brevo API error:', res.status, errText);
      return 'FAILED_FALLBACK_LOGGED';
    }
    return 'SENT_BREVO';
  } catch (err) {
    console.error('Brevo fetch error:', err);
    return 'FAILED_FALLBACK_LOGGED';
  }
}

export async function sendOrderNotification(params: {
  orderId: string | null;
  recipientEmail: string;
  recipientName?: string;
  eventType:
    | 'ORDER_CONFIRMED'
    | 'PROOF_READY'
    | 'PROOF_APPROVED'
    | 'CHANGES_REQUESTED'
    | 'STATUS_UPDATED'
    | 'ORDER_COMPLETED'
    | 'AUTH_MAGIC_LINK';
  subject: string;
  badge?: string;
  title?: string;
  htmlBody: string;
  ctaLabel?: string;
  ctaUrl?: string;
  secondaryLabel?: string;
  secondaryUrl?: string;
}): Promise<string> {
  const baseUrl = getAppBaseUrl();
  const fullHtml = buildPresslineEmailHtml({
    badge: params.badge || params.eventType.replace(/_/g, ' '),
    title: params.title || params.subject,
    bodyHtml: params.htmlBody,
    ctaLabel: params.ctaLabel || 'Open Customer Portal',
    ctaUrl: params.ctaUrl || `${baseUrl}/dashboard`,
    secondaryLabel: params.secondaryLabel,
    secondaryUrl: params.secondaryUrl,
  });

  const status = await sendViaBrevo({
    toEmail: params.recipientEmail,
    toName: params.recipientName,
    subject: params.subject,
    htmlContent: fullHtml,
  });

  try {
    await query(
      `INSERT INTO notification_logs (order_id, recipient_email, event_type, subject, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [params.orderId, params.recipientEmail, params.eventType, params.subject, status]
    );
  } catch (err) {
    console.error('Failed to write notification_logs:', err);
  }

  return status;
}

export async function sendAdminAlert(params: {
  orderId: string;
  eventType:
    | 'ADMIN_NEW_ORDER'
    | 'ADMIN_PROOF_APPROVED'
    | 'ADMIN_CHANGES_REQUESTED';
  subject: string;
  title: string;
  htmlBody: string;
}): Promise<void> {
  const adminEmail =
    process.env.ADMIN_ALERT_EMAIL || 'nakulsejwaroffice@gmail.com';
  const baseUrl = getAppBaseUrl();

  const fullHtml = buildPresslineEmailHtml({
    badge: 'ADMIN ALERT',
    title: params.title,
    bodyHtml: params.htmlBody,
    ctaLabel: 'Open Production Console',
    ctaUrl: `${baseUrl}/admin`,
    footerNote: 'Pressline Internal Production Alert',
  });

  const status = await sendViaBrevo({
    toEmail: adminEmail,
    toName: 'Pressline Production Admin',
    subject: params.subject,
    htmlContent: fullHtml,
  });

  try {
    await query(
      `INSERT INTO notification_logs (order_id, recipient_email, event_type, subject, status)
       VALUES ($1, $2, $3, $4, $5)`,
      [params.orderId, adminEmail, params.eventType, params.subject, status]
    );
  } catch (err) {
    console.error('Failed to write admin notification_logs:', err);
  }
}
