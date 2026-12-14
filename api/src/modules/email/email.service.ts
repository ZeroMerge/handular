export class EmailService {
  private getConfig() {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || 'Handular <noreply@handular.com>';
    const isConfigured = !!apiKey && !apiKey.includes('placeholder');
    return { apiKey, from, isConfigured };
  }

  async sendEmail(params: {
    to: string;
    subject: string;
    html: string;
  }): Promise<boolean> {
    const { apiKey, from, isConfigured } = this.getConfig();
    if (!isConfigured || !apiKey) {
      console.log(`[EmailService] (Preview - RESEND_API_KEY not set) To: ${params.to} | Subject: ${params.subject}`);
      return false;
    }

    try {
      const res = await fetch('https://api.resend.com/emails', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${apiKey}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          from,
          to: [params.to],
          subject: params.subject,
          html: params.html,
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        console.warn('[EmailService] Resend API error:', errText);
        return false;
      }
      return true;
    } catch (err) {
      console.warn('[EmailService] Failed to send email:', err);
      return false;
    }
  }

  async sendWelcomeEmail(to: string, fullName: string) {
    return this.sendEmail({
      to,
      subject: 'Welcome to Handular Campus Marketplace',
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#10393b;">
          <h2 style="margin-bottom:8px;">Welcome to Handular, ${fullName}!</h2>
          <p style="color:#444;line-height:1.6;">
            Your student account is ready. Submit a laptop or phone request anytime and verified campus vendors will send offers straight to your portal.
          </p>
          <p style="margin-top:20px;">
            <a href="https://app.handular.com" style="background:#10393b;color:#fff;padding:10px 18px;border-radius:6px;text-decoration:none;display:inline-block;">Open Handular App</a>
          </p>
        </div>
      `,
    });
  }

  async sendPasswordResetCode(to: string, code: string) {
    return this.sendEmail({
      to,
      subject: 'Your Handular Password Reset Code',
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#10393b;">
          <h2>Reset Your Password</h2>
          <p style="color:#444;">Use this 6-digit code to reset your Handular password. It expires in 15 minutes.</p>
          <div style="font-size:28px;font-weight:bold;letter-spacing:6px;background:#f5f4ef;padding:14px 20px;border-radius:8px;display:inline-block;margin:12px 0;">
            ${code}
          </div>
          <p style="color:#777;font-size:12px;">If you did not request this, you can safely ignore this email.</p>
        </div>
      `,
    });
  }

  async sendDealConfirmationEmail(params: {
    to: string;
    buyerName: string;
    publicToken: string;
    trackingCode?: string | null;
    deviceName: string;
    price: number;
  }) {
    return this.sendEmail({
      to: params.to,
      subject: `Deal Locked: #${params.publicToken} (${params.deviceName})`,
      html: `
        <div style="font-family:sans-serif;max-width:520px;margin:0 auto;color:#10393b;">
          <h2>Deal Locked In!</h2>
          <p style="color:#444;line-height:1.6;">
            Hi ${params.buyerName}, you have locked in <strong>${params.deviceName}</strong> for <strong>₦${Number(params.price).toLocaleString()}</strong>.
          </p>
          <div style="background:#f5f4ef;padding:14px 18px;border-radius:8px;margin:16px 0;">
            <div><strong>Request ID:</strong> #${params.publicToken}</div>
            ${params.trackingCode ? `<div style="margin-top:6px;"><strong>Campus Pickup Code:</strong> ${params.trackingCode}</div>` : ''}
          </div>
          <p style="color:#444;line-height:1.6;">
            Campus ops is coordinating physical inspection at the desk. Track live updates anytime at <a href="https://app.handular.com">app.handular.com</a>.
          </p>
        </div>
      `,
    });
  }
}

export const emailService = new EmailService();
