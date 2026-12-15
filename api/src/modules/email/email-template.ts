function escapeHtml(value: string): string {
  return value
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function getEmailLogoUrl(): string {
  const base = (process.env.CLIENT_URL || 'https://app.handular.com').replace(/\/$/, '');
  if (base.startsWith('https://')) {
    return `${base}/handular_icon.png`;
  }
  return 'https://app.handular.com/handular_icon.png';
}

export interface HandularEmailTemplateOptions {
  title: string;
  subtitle: string;
  otpCode?: string;
  expiryMinutes?: number;
  details?: Array<{ label: string; value: string }>;
  actionLabel?: string;
  actionUrl?: string;
  footnote?: string;
}

/**
 * Clean, lightweight Handular transactional email template with optimized PNG logo,
 * escaped content, and minimal footer.
 */
export function renderHandularEmailTemplate(opts: HandularEmailTemplateOptions): string {
  const logoUrl = getEmailLogoUrl();
  const title = escapeHtml(opts.title);
  const subtitle = escapeHtml(opts.subtitle);
  const footnote = escapeHtml(
    opts.footnote || "If you didn't request this, you can safely ignore this email."
  );

  const codeBlock = opts.otpCode
    ? `
      <div style="background-color:#eceae2;border-radius:12px;padding:24px 16px;text-align:center;margin:24px 0;">
        <div style="font-size:32px;font-weight:700;letter-spacing:0.22em;color:#10393b;font-family:'Inter Tight',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,sans-serif;font-variant-numeric:tabular-nums;padding-left:0.22em;">
          ${escapeHtml(opts.otpCode)}
        </div>
        ${
          opts.expiryMinutes
            ? `<p style="font-size:12px;color:#666666;margin:10px 0 0 0;">Expires in ${opts.expiryMinutes} minutes</p>`
            : ''
        }
      </div>`
    : '';

  const detailsBlock =
    opts.details && opts.details.length > 0
      ? `
      <div style="background-color:#eceae2;border-radius:12px;padding:16px 18px;margin:20px 0;">
        ${opts.details
          .map(
            (item, idx) => `
          <div style="font-size:13px;color:#10393b;${idx > 0 ? 'margin-top:8px;' : ''}">
            <span style="color:#666666;">${escapeHtml(item.label)}:</span>
            <strong style="margin-left:6px;">${escapeHtml(item.value)}</strong>
          </div>`
          )
          .join('')}
      </div>`
      : '';

  const actionBlock =
    opts.actionUrl && opts.actionLabel
      ? `
      <div style="margin:24px 0;">
        <a href="${escapeHtml(opts.actionUrl)}" style="display:inline-block;background-color:#10393b;color:#ffffff;text-decoration:none;padding:12px 24px;border-radius:8px;font-size:14px;font-weight:600;">
          ${escapeHtml(opts.actionLabel)}
        </a>
      </div>`
      : '';

  return `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width,initial-scale=1.0" />
  <title>${title}</title>
</head>
<body style="margin:0;padding:0;background-color:#f5f4ef;font-family:'Inter Tight',-apple-system,BlinkMacSystemFont,'Segoe UI',Roboto,Helvetica,Arial,sans-serif;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="background-color:#f5f4ef;padding:32px 16px;">
    <tr>
      <td align="center">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width:520px;background-color:#ffffff;border-radius:16px;padding:32px 28px;">
          <tr>
            <td align="left" style="padding-bottom:20px;">
              <table role="presentation" cellspacing="0" cellpadding="0">
                <tr>
                  <td style="vertical-align:middle;padding-right:10px;">
                    <img src="${escapeHtml(logoUrl)}" alt="Handular" width="32" height="32" style="display:block;border-radius:6px;" />
                  </td>
                  <td style="vertical-align:middle;font-size:16px;font-weight:600;color:#10393b;letter-spacing:-0.01em;">
                    Handular
                  </td>
                </tr>
              </table>
            </td>
          </tr>
          <tr>
            <td>
              <h1 style="margin:0 0 10px 0;font-size:22px;font-weight:600;color:#10393b;line-height:1.3;">
                ${title}
              </h1>
              <p style="margin:0;font-size:14px;color:#4a5556;line-height:1.6;">
                ${subtitle}
              </p>
              ${codeBlock}
              ${detailsBlock}
              ${actionBlock}
              <p style="margin:24px 0 0 0;font-size:12px;color:#777777;line-height:1.5;">
                ${footnote}
              </p>
            </td>
          </tr>
          <tr>
            <td style="padding-top:24px;border-top:1px solid #eceae2;margin-top:24px;">
              <p style="margin:0;font-size:11px;color:#888888;">
                Handular Campus Marketplace &middot; Safe Verified Device Deals
              </p>
            </td>
          </tr>
        </table>
      </td>
    </tr>
  </table>
</body>
</html>`;
}
