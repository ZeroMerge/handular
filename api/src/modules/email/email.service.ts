import { renderHandularEmailTemplate } from './email-template';

export class EmailService {
  lastError: string | null = null;

  private getConfig() {
    const apiKey = process.env.RESEND_API_KEY;
    const from = process.env.EMAIL_FROM || 'Handular <noreply@mail.handular.com>';
    const isConfigured = !!apiKey && !apiKey.includes('placeholder');
    return { apiKey, from, isConfigured };
  }

  async sendEmail(params: {
    to: string;
    subject: string;
    html: string;
  }): Promise<boolean> {
    this.lastError = null;
    const { apiKey, from, isConfigured } = this.getConfig();
    if (!isConfigured || !apiKey) {
      this.lastError = 'Email service is not configured (RESEND_API_KEY missing).';
      console.log(
        `[EmailService] (Preview - RESEND_API_KEY not set) To: ${params.to} | Subject: ${params.subject}`
      );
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
        this.lastError = `Email delivery failed (${res.status}): ${errText}`;
        console.warn('[EmailService] Resend API error:', errText);
        return false;
      }
      return true;
    } catch (err: any) {
      this.lastError = err?.message || 'Email delivery request failed.';
      console.warn('[EmailService] Failed to send email:', err);
      return false;
    }
  }

  async sendSignupOtp(to: string, code: string, fullName?: string) {
    const greeting = fullName ? `Hi ${fullName}, enter` : 'Enter';
    return this.sendEmail({
      to,
      subject: `${code} is your Handular verification code`,
      html: renderHandularEmailTemplate({
        title: 'Verify your email',
        subtitle: `${greeting} this 6-digit code to finish creating your Handular student account.`,
        otpCode: code,
        expiryMinutes: 10,
      }),
    });
  }

  async sendPasswordResetCode(to: string, code: string) {
    return this.sendEmail({
      to,
      subject: `${code} is your Handular password reset code`,
      html: renderHandularEmailTemplate({
        title: 'Reset your password',
        subtitle:
          'Enter this 6-digit code in Handular to set a new password for your account.',
        otpCode: code,
        expiryMinutes: 10,
      }),
    });
  }

  async sendWelcomeEmail(to: string, fullName: string) {
    const clientUrl = (process.env.CLIENT_URL || 'https://app.handular.com').replace(
      /\/$/,
      ''
    );
    return this.sendEmail({
      to,
      subject: 'Welcome to Handular Campus Marketplace',
      html: renderHandularEmailTemplate({
        title: `Welcome to Handular, ${fullName}`,
        subtitle:
          'Your student account is verified. Submit a laptop or phone request anytime and verified campus vendors will send offers straight to your portal.',
        actionLabel: 'Open Handular App',
        actionUrl: clientUrl,
        footnote: 'Need help with a request? Reply to our campus support desk anytime.',
      }),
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
    const clientUrl = (process.env.CLIENT_URL || 'https://app.handular.com').replace(
      /\/$/,
      ''
    );
    const details = [
      { label: 'Device', value: params.deviceName },
      { label: 'Agreed Price', value: `₦${Number(params.price).toLocaleString()}` },
      { label: 'Request ID', value: `#${params.publicToken}` },
    ];
    if (params.trackingCode) {
      details.push({ label: 'Campus Pickup Code', value: params.trackingCode });
    }

    return this.sendEmail({
      to: params.to,
      subject: `Deal Locked: #${params.publicToken} (${params.deviceName})`,
      html: renderHandularEmailTemplate({
        title: 'Deal locked in!',
        subtitle: `Hi ${params.buyerName}, campus operations is preparing your device for physical inspection and handover.`,
        details,
        actionLabel: 'Track Your Deal',
        actionUrl: `${clientUrl}/?token=${encodeURIComponent(params.publicToken)}&view=tracker`,
        footnote: 'Keep your campus pickup code private until inspection is complete.',
      }),
    });
  }

  async sendOfferApprovedEmail(params: {
    to: string;
    buyerName: string;
    publicToken: string;
    deviceName: string;
    price: number;
  }) {
    const clientUrl = (process.env.CLIENT_URL || 'https://app.handular.com').replace(
      /\/$/,
      ''
    );
    return this.sendEmail({
      to: params.to,
      subject: `New Verified Offer for #${params.publicToken}: ${params.deviceName}`,
      html: renderHandularEmailTemplate({
        title: 'A verified offer is ready!',
        subtitle: `Hi ${params.buyerName}, campus staff reviewed and approved a matching offer for your request.`,
        details: [
          { label: 'Device', value: params.deviceName },
          { label: 'Price', value: `₦${Number(params.price).toLocaleString()}` },
          { label: 'Request ID', value: `#${params.publicToken}` },
        ],
        actionLabel: 'Compare & Select Offer',
        actionUrl: `${clientUrl}/offers/${encodeURIComponent(params.publicToken)}`,
        footnote: 'Review the specs and photos on Handular before the request expires.',
      }),
    });
  }

  async sendStaffInviteEmail(params: {
    to: string;
    fullName: string;
    role: string;
    tempPassword: string;
  }) {
    const adminUrl = (process.env.ADMIN_URL || 'https://platform.handular.com').replace(
      /\/$/,
      ''
    );
    return this.sendEmail({
      to: params.to,
      subject: 'You have been invited to Handular Platform',
      html: renderHandularEmailTemplate({
        title: `Welcome to the team, ${params.fullName}`,
        subtitle: `You have been added as ${params.role} on the Handular Operations Platform.`,
        details: [
          { label: 'Login Email', value: params.to },
          { label: 'Temporary Password', value: params.tempPassword },
          { label: 'Role', value: params.role },
        ],
        actionLabel: 'Open Admin Platform',
        actionUrl: adminUrl,
        footnote: 'Sign in and keep your password secure.',
      }),
    });
  }
}

export const emailService = new EmailService();
