import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { z } from 'zod';
import { prisma } from '../common/prisma';
import { emailService } from '../email/email.service';
import { mediaService } from '../media/media.service';
import {
  OtpService,
  OtpServiceError,
  hashPassword,
  verifyPassword,
} from './otp.service';
import {
  rateLimitAuthPw,
  rateLimitOtpSend,
  rateLimitOtpVerify,
} from '../../plugins/rate-limit';

const RegisterSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6, 'Password must be at least 6 characters'),
  fullName: z.string().min(2, 'Name must be at least 2 characters'),
  phone: z.string().min(8, 'Phone number is required'),
  campus: z.string().default('UNILAG'),
});

const VerifySignupSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Code must be 6 digits'),
});

const LoginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(1, 'Password is required'),
});

const ResetPasswordSchema = z.object({
  email: z.string().email(),
  code: z.string().length(6, 'Code must be 6 digits'),
  newPassword: z.string().min(6, 'Password must be at least 6 characters'),
});

function issueStudentSession(
  fastify: FastifyInstance,
  user: { id: string; email: string }
) {
  const token = fastify.jwt.sign(
    { sub: user.id, email: user.email, role: 'STUDENT' },
    { expiresIn: '7d' }
  );
  const refreshToken = fastify.jwt.sign(
    { sub: user.id, email: user.email, role: 'STUDENT_REFRESH' },
    { expiresIn: '30d' }
  );
  return { token, refreshToken };
}

function serializeUser(user: {
  id: string;
  email: string;
  fullName: string;
  phone: string;
  campus: string;
  avatarUrl: string | null;
}) {
  return {
    id: user.id,
    email: user.email,
    fullName: user.fullName,
    phone: user.phone,
    campus: user.campus,
    avatarUrl: user.avatarUrl,
  };
}

export async function authRoutes(fastify: FastifyInstance) {
  // 1A. Send 6-Digit Signup Verification OTP
  fastify.post(
    '/api/v1/auth/otp/send-signup',
    { preHandler: [rateLimitOtpSend] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parse = RegisterSchema.safeParse(request.body);
      if (!parse.success) {
        return reply.status(400).send({
          error: parse.error.errors[0]?.message || 'Validation failed',
          details: parse.error.errors,
        });
      }

      try {
        const result = await OtpService.sendSignupOtp(parse.data);
        return reply.send(result);
      } catch (err: any) {
        if (err instanceof OtpServiceError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        fastify.log.error(err);
        return reply.status(500).send({ error: 'Failed to send verification code' });
      }
    }
  );

  // 1B. Verify 6-Digit Signup OTP & Create Account
  fastify.post(
    '/api/v1/auth/otp/verify-signup',
    { preHandler: [rateLimitOtpVerify] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parse = VerifySignupSchema.safeParse(request.body);
      if (!parse.success) {
        return reply.status(400).send({
          error: parse.error.errors[0]?.message || 'Valid email and 6-digit code are required',
        });
      }

      try {
        const user = await OtpService.verifySignupOtp(parse.data.email, parse.data.code);
        const { token, refreshToken } = issueStudentSession(fastify, user);
        return reply.status(201).send({
          message: 'Account verified and created successfully',
          token,
          refreshToken,
          user: serializeUser(user),
        });
      } catch (err: any) {
        if (err instanceof OtpServiceError) {
          return reply.status(err.statusCode).send({ error: err.message });
        }
        fastify.log.error(err);
        return reply.status(500).send({ error: 'Verification failed' });
      }
    }
  );

  // 1C. Direct Student Registration (kept for compatibility; sends welcome email)
  fastify.post(
    '/api/v1/auth/register',
    { preHandler: [rateLimitAuthPw] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parse = RegisterSchema.safeParse(request.body);
      if (!parse.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parse.error.errors,
        });
      }

      const { email, password, fullName, phone, campus } = parse.data;
      const existing = await prisma.studentUser.findUnique({
        where: { email: email.toLowerCase() },
      });

      if (existing) {
        return reply.status(409).send({ error: 'An account with this email already exists' });
      }

      const passwordHash = hashPassword(password);
      const user = await prisma.studentUser.create({
        data: {
          email: email.toLowerCase(),
          passwordHash,
          fullName,
          phone,
          campus,
        },
      });

      const { token, refreshToken } = issueStudentSession(fastify, user);
      emailService.sendWelcomeEmail(user.email, user.fullName).catch(() => {});

      return reply.status(201).send({
        message: 'Account created successfully',
        token,
        refreshToken,
        user: serializeUser(user),
      });
    }
  );

  // 2. Student Login
  fastify.post(
    '/api/v1/auth/login',
    { preHandler: [rateLimitAuthPw] },
    async (request: FastifyRequest, reply: FastifyReply) => {
      const parse = LoginSchema.safeParse(request.body);
      if (!parse.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parse.error.errors,
        });
      }

      const { email, password } = parse.data;
      const user = await prisma.studentUser.findUnique({
        where: { email: email.toLowerCase().trim() },
      });

      if (!user || !verifyPassword(password, user.passwordHash)) {
        return reply.status(401).send({ error: 'Invalid email or password' });
      }

      const { token, refreshToken } = issueStudentSession(fastify, user);

      return reply.send({
        message: 'Logged in successfully',
        token,
        refreshToken,
        user: serializeUser(user),
      });
    }
  );

  // 2B. Refresh Session Token
  fastify.post('/api/v1/auth/refresh', async (request: FastifyRequest, reply: FastifyReply) => {
    const { refreshToken } = (request.body as { refreshToken?: string }) || {};
    if (!refreshToken) {
      return reply.status(400).send({ error: 'refreshToken is required' });
    }

    try {
      const decoded = fastify.jwt.verify<{ sub?: string; email?: string; role?: string }>(
        refreshToken
      );
      if (!decoded?.sub || decoded.role !== 'STUDENT_REFRESH') {
        return reply.status(401).send({ error: 'Invalid refresh token' });
      }

      const user = await prisma.studentUser.findUnique({ where: { id: decoded.sub } });
      if (!user) {
        return reply.status(404).send({ error: 'User not found' });
      }

      const session = issueStudentSession(fastify, user);
      return reply.send({
        ...session,
        user: serializeUser(user),
      });
    } catch {
      return reply.status(401).send({ error: 'Expired or invalid refresh token' });
    }
  });

  // 3. Current User Profile & Request History
  fastify.get('/api/v1/auth/me', async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Missing or invalid token' });
    }

    const token = authHeader.split(' ')[1];
    let decoded: { sub?: string; email?: string };
    try {
      decoded = fastify.jwt.verify<{ sub?: string; email?: string }>(token);
    } catch {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }
    if (!decoded?.sub) {
      return reply.status(401).send({ error: 'Invalid token' });
    }

    const user = await prisma.studentUser.findUnique({
      where: { id: decoded.sub },
      include: {
        requests: {
          orderBy: { createdAt: 'desc' },
          include: {
            offers: {
              where: { isPublishedToBuyer: true },
              orderBy: { price: 'asc' },
            },
          },
        },
      },
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({
      user: serializeUser(user),
      requests: user.requests.map((r) => ({
        id: r.id,
        publicToken: r.publicToken,
        category: r.category,
        maxBudget: r.maxBudget,
        status: r.status,
        createdAt: r.createdAt,
        offersCount: r.offers.length,
        lowestOffer: r.offers.length > 0 ? r.offers[0].price : null,
      })),
    });
  });

  // 4. Update Profile / Avatar
  fastify.post('/api/v1/auth/avatar', async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Missing or invalid token' });
    }

    const token = authHeader.split(' ')[1];
    let decoded: { sub?: string; email?: string };
    try {
      decoded = fastify.jwt.verify<{ sub?: string; email?: string }>(token);
    } catch {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }
    if (!decoded?.sub) {
      return reply.status(401).send({ error: 'Invalid token' });
    }

    const { avatarUrl } = (request.body as any) || {};
    if (!avatarUrl) {
      return reply.status(400).send({ error: 'avatarUrl is required' });
    }

    const updated = await prisma.studentUser.update({
      where: { id: decoded.sub },
      data: { avatarUrl },
    });

    return reply.send({
      message: 'Avatar updated successfully',
      user: serializeUser(updated),
    });
  });

  // 5. Send Password Reset OTP (both canonical paths supported)
  const handleSendReset = async (request: FastifyRequest, reply: FastifyReply) => {
    const { email } = (request.body as { email?: string }) || {};
    if (!email) {
      return reply.status(400).send({ error: 'Email is required' });
    }

    try {
      const result = await OtpService.sendResetOtp(email);
      return reply.send(result);
    } catch (err: any) {
      if (err instanceof OtpServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      fastify.log.error(err);
      return reply.status(500).send({ error: 'Failed to send reset code' });
    }
  };

  fastify.post('/api/v1/auth/forgot-password', { preHandler: [rateLimitOtpSend] }, handleSendReset);
  fastify.post('/api/v1/auth/otp/send-reset', { preHandler: [rateLimitOtpSend] }, handleSendReset);

  // 6. Verify Password Reset OTP & Update Password (both canonical paths supported)
  const handleVerifyReset = async (request: FastifyRequest, reply: FastifyReply) => {
    const parse = ResetPasswordSchema.safeParse(request.body);
    if (!parse.success) {
      return reply.status(400).send({
        error: parse.error.errors[0]?.message || 'Valid email, 6-digit code, and password (min 6 chars) are required',
      });
    }

    try {
      const user = await OtpService.verifyResetOtp(
        parse.data.email,
        parse.data.code,
        parse.data.newPassword
      );
      const { token, refreshToken } = issueStudentSession(fastify, user);
      return reply.send({
        message: 'Password reset successfully.',
        token,
        refreshToken,
        user: serializeUser(user),
      });
    } catch (err: any) {
      if (err instanceof OtpServiceError) {
        return reply.status(err.statusCode).send({ error: err.message });
      }
      fastify.log.error(err);
      return reply.status(500).send({ error: 'Failed to reset password' });
    }
  };

  fastify.post('/api/v1/auth/reset-password', { preHandler: [rateLimitOtpVerify] }, handleVerifyReset);
  fastify.post('/api/v1/auth/otp/verify-reset', { preHandler: [rateLimitOtpVerify] }, handleVerifyReset);

  // 7. Delete Student Account & Clean Up Cloudinary Media Folder
  fastify.delete('/api/v1/auth/account', async (request: FastifyRequest, reply: FastifyReply) => {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({ error: 'Missing or invalid token' });
    }

    const token = authHeader.split(' ')[1];
    let decoded: { sub?: string };
    try {
      decoded = fastify.jwt.verify<{ sub?: string }>(token);
    } catch {
      return reply.status(401).send({ error: 'Invalid or expired token' });
    }
    if (!decoded?.sub) {
      return reply.status(401).send({ error: 'Invalid token' });
    }

    await mediaService.deleteFolder(`handular/students/${decoded.sub}`).catch(() => {});

    await prisma.studentUser.delete({
      where: { id: decoded.sub },
    });

    return reply.send({ message: 'Account deleted successfully' });
  });
}
