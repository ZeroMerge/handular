import crypto from 'crypto';
import { prisma } from '../common/prisma';
import { emailService } from '../email/email.service';

export function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return `${salt}:${hash}`;
}

export function verifyPassword(password: string, stored: string): boolean {
  const [salt, key] = stored.split(':');
  if (!salt || !key) return false;
  const hash = crypto.scryptSync(password, salt, 64).toString('hex');
  return crypto.timingSafeEqual(Buffer.from(hash, 'hex'), Buffer.from(key, 'hex'));
}

export class OtpServiceError extends Error {
  statusCode: number;
  constructor(message: string, statusCode = 400) {
    super(message);
    this.statusCode = statusCode;
  }
}

export class OtpService {
  private static readonly OTP_EXPIRY_MINUTES = 10;
  private static readonly RESEND_COOLDOWN_SECONDS = 60;
  private static readonly MAX_ATTEMPTS = 5;

  private static getOtpKey(): Buffer {
    const secret =
      process.env.SUPABASE_JWT_SECRET ||
      process.env.JWT_SECRET ||
      'handular-dev-jwt-secret';
    return crypto.createHash('sha256').update(secret).digest();
  }

  private static hashCode(code: string): string {
    return crypto.createHash('sha256').update(code.trim()).digest('hex');
  }

  private static verifyCodeHash(code: string, expectedHash: string): boolean {
    const actual = Buffer.from(this.hashCode(code), 'hex');
    const expected = Buffer.from(expectedHash, 'hex');
    if (actual.length !== expected.length) return false;
    return crypto.timingSafeEqual(actual, expected);
  }

  private static encryptSecret(plaintext: string): string {
    const iv = crypto.randomBytes(12);
    const cipher = crypto.createCipheriv('aes-256-gcm', this.getOtpKey(), iv);
    const enc = Buffer.concat([cipher.update(plaintext, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();
    return `enc:${iv.toString('hex')}:${tag.toString('hex')}:${enc.toString('hex')}`;
  }

  private static decryptSecret(cipherText: string): string {
    if (!cipherText) return '';
    if (!cipherText.startsWith('enc:')) return cipherText;
    const [, ivHex, tagHex, encHex] = cipherText.split(':');
    const decipher = crypto.createDecipheriv(
      'aes-256-gcm',
      this.getOtpKey(),
      Buffer.from(ivHex, 'hex')
    );
    decipher.setAuthTag(Buffer.from(tagHex, 'hex'));
    return Buffer.concat([
      decipher.update(Buffer.from(encHex, 'hex')),
      decipher.final(),
    ]).toString('utf8');
  }

  private static generateNumericOtp(): string {
    return crypto.randomInt(100000, 1000000).toString();
  }

  private static async enforceCooldown(email: string, purpose: string) {
    const latest = await prisma.otpCode.findFirst({
      where: { email, purpose, consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (latest) {
      const elapsedSec = (Date.now() - latest.createdAt.getTime()) / 1000;
      if (elapsedSec < this.RESEND_COOLDOWN_SECONDS) {
        const wait = Math.ceil(this.RESEND_COOLDOWN_SECONDS - elapsedSec);
        throw new OtpServiceError(
          `Please wait ${wait}s before requesting another code.`,
          429
        );
      }
    }
  }

  static async sendSignupOtp(params: {
    email: string;
    password: string;
    fullName: string;
    phone: string;
    campus: string;
  }) {
    const email = params.email.toLowerCase().trim();

    const existing = await prisma.studentUser.findUnique({ where: { email } });
    if (existing) {
      throw new OtpServiceError(
        'An account with this email already exists. Please sign in instead.',
        409
      );
    }

    await this.enforceCooldown(email, 'SIGNUP');

    const code = this.generateNumericOtp();
    const expiresAt = new Date(Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000);

    // Invalidate previous unconsumed signup OTPs for this email
    await prisma.otpCode.updateMany({
      where: { email, purpose: 'SIGNUP', consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const otpRecord = await prisma.otpCode.create({
      data: {
        email,
        codeHash: this.hashCode(code),
        purpose: 'SIGNUP',
        expiresAt,
        metadata: {
          fullName: params.fullName.trim(),
          phone: params.phone.trim(),
          campus: params.campus || 'UNILAG',
          encPassword: this.encryptSecret(params.password),
        },
      },
    });

    const sent = await emailService.sendSignupOtp(email, code, params.fullName.trim());
    if (!sent) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      throw new OtpServiceError(
        emailService.lastError ||
          'Could not send verification email. Please try again shortly.',
        502
      );
    }
    return {
      message: 'Verification code sent to your email.',
      expiresInMinutes: this.OTP_EXPIRY_MINUTES,
      cooldownSeconds: this.RESEND_COOLDOWN_SECONDS,
    };
  }

  static async verifySignupOtp(emailRaw: string, codeRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const code = codeRaw.trim();

    const record = await prisma.otpCode.findFirst({
      where: { email, purpose: 'SIGNUP', consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new OtpServiceError(
        'No active verification code found. Please request a new code.',
        400
      );
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new OtpServiceError(
        'Verification code expired. Please request a new one.',
        400
      );
    }

    if (record.attempts >= this.MAX_ATTEMPTS) {
      throw new OtpServiceError(
        'Too many incorrect attempts. Please request a new code.',
        429
      );
    }

    if (!this.verifyCodeHash(code, record.codeHash)) {
      await prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      const remaining = Math.max(0, this.MAX_ATTEMPTS - (record.attempts + 1));
      throw new OtpServiceError(
        `Invalid verification code. ${remaining} attempt(s) remaining.`,
        400
      );
    }

    const meta = (record.metadata || {}) as {
      fullName?: string;
      phone?: string;
      campus?: string;
      encPassword?: string;
    };

    const password = this.decryptSecret(meta.encPassword || '');
    if (!password) {
      throw new OtpServiceError(
        'Signup data expired. Please restart registration.',
        400
      );
    }

    const existing = await prisma.studentUser.findUnique({ where: { email } });
    if (existing) {
      throw new OtpServiceError(
        'An account with this email already exists.',
        409
      );
    }

    const passwordHash = hashPassword(password);

    const user = await prisma.$transaction(async (tx) => {
      await tx.otpCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });

      return tx.studentUser.create({
        data: {
          email,
          passwordHash,
          fullName: meta.fullName || 'Student',
          phone: meta.phone || '',
          campus: meta.campus || 'UNILAG',
        },
      });
    });

    emailService.sendWelcomeEmail(user.email, user.fullName).catch(() => {});
    return user;
  }

  static async sendResetOtp(emailRaw: string) {
    const email = emailRaw.toLowerCase().trim();
    const user = await prisma.studentUser.findUnique({ where: { email } });

    // Always return same public response to avoid account enumeration,
    // but still enforce cooldown when the user exists
    if (!user) {
      return {
        message: 'If an account exists for that email, a 6-digit reset code has been sent.',
        expiresInMinutes: this.OTP_EXPIRY_MINUTES,
      };
    }

    await this.enforceCooldown(email, 'PASSWORD_RESET');

    const code = this.generateNumericOtp();
    const expiresAt = new Date(Date.now() + this.OTP_EXPIRY_MINUTES * 60 * 1000);

    await prisma.otpCode.updateMany({
      where: { email, purpose: 'PASSWORD_RESET', consumedAt: null },
      data: { consumedAt: new Date() },
    });

    const otpRecord = await prisma.otpCode.create({
      data: {
        email,
        codeHash: this.hashCode(code),
        purpose: 'PASSWORD_RESET',
        expiresAt,
      },
    });

    const sent = await emailService.sendPasswordResetCode(email, code);
    if (!sent) {
      await prisma.otpCode.update({
        where: { id: otpRecord.id },
        data: { consumedAt: new Date() },
      });
      throw new OtpServiceError(
        emailService.lastError ||
          'Could not send password reset email. Please try again shortly.',
        502
      );
    }
    return {
      message: 'If an account exists for that email, a 6-digit reset code has been sent.',
      expiresInMinutes: this.OTP_EXPIRY_MINUTES,
      cooldownSeconds: this.RESEND_COOLDOWN_SECONDS,
    };
  }

  static async verifyResetOtp(emailRaw: string, codeRaw: string, newPassword: string) {
    const email = emailRaw.toLowerCase().trim();
    const code = codeRaw.trim();

    const record = await prisma.otpCode.findFirst({
      where: { email, purpose: 'PASSWORD_RESET', consumedAt: null },
      orderBy: { createdAt: 'desc' },
    });

    if (!record) {
      throw new OtpServiceError('Invalid or expired reset code.', 400);
    }

    if (record.expiresAt.getTime() < Date.now()) {
      throw new OtpServiceError(
        'Reset code expired. Please request a new one.',
        400
      );
    }

    if (record.attempts >= this.MAX_ATTEMPTS) {
      throw new OtpServiceError(
        'Too many incorrect attempts. Please request a new code.',
        429
      );
    }

    if (!this.verifyCodeHash(code, record.codeHash)) {
      await prisma.otpCode.update({
        where: { id: record.id },
        data: { attempts: { increment: 1 } },
      });
      throw new OtpServiceError('Invalid reset code.', 400);
    }

    const passwordHash = hashPassword(newPassword);

    const user = await prisma.$transaction(async (tx) => {
      await tx.otpCode.update({
        where: { id: record.id },
        data: { consumedAt: new Date() },
      });

      return tx.studentUser.update({
        where: { email },
        data: { passwordHash },
      });
    });

    return user;
  }
}
