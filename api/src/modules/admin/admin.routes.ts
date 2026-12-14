import { FastifyInstance } from 'fastify';
import { ReviewStatus } from '@prisma/client';
import { z } from 'zod';
import { broadcastService } from '../broadcast/broadcast.service';
import { prisma } from '../common/prisma';
import { mediaService } from '../media/media.service';
import { authenticateStaff, invalidateStaffCache } from '../../plugins/auth';
import { rateLimitAuthPw } from '../../plugins/rate-limit';
import { hashPassword, verifyPassword } from '../auth/otp.service';
import { emailService } from '../email/email.service';

const CreateSellerSchema = z.object({
  businessName: z.string().min(2),
  contactName: z.string().min(2),
  whatsappNumber: z.string().min(10),
  telegramHandle: z.string().optional(),
  categories: z.array(z.enum(['LAPTOPS', 'PHONES', 'ACCESSORIES'])).min(1),
  notes: z.string().optional(),
  physicalLocation: z.string().optional(),
  verificationTier: z.enum(['BASIC', 'TIER_1_VERIFIED']).optional(),
  stallPhoto: z.string().optional(),
  ninOrId: z.string().optional(),
  bankName: z.string().optional(),
  accountNumber: z.string().optional(),
  accountName: z.string().optional(),
});

interface SellerExtraInfo {
  notes?: string;
  physicalLocation?: string;
  verificationTier?: 'BASIC' | 'TIER_1_VERIFIED';
  stallPhoto?: string;
  ninOrId?: string;
  bankName?: string;
  accountNumber?: string;
  accountName?: string;
}

function packSellerExtra(data: any): string {
  const payload: SellerExtraInfo = {
    notes: data.notes || '',
    physicalLocation: data.physicalLocation || '',
    verificationTier: data.verificationTier || 'TIER_1_VERIFIED',
    stallPhoto: data.stallPhoto || '',
    ninOrId: data.ninOrId || '',
    bankName: data.bankName || '',
    accountNumber: data.accountNumber || '',
    accountName: data.accountName || '',
  };
  return JSON.stringify(payload);
}

function unpackSeller(seller: any) {
  if (!seller) return seller;
  let extra: SellerExtraInfo = {};
  if (seller.notes) {
    try {
      if (
        typeof seller.notes === 'string' &&
        seller.notes.startsWith('{') &&
        seller.notes.endsWith('}')
      ) {
        extra = JSON.parse(seller.notes);
      } else {
        extra = { notes: seller.notes };
      }
    } catch {
      extra = { notes: seller.notes };
    }
  }
  return {
    ...seller,
    notes:
      extra.notes ||
      (typeof seller.notes === 'string' && !seller.notes.startsWith('{')
        ? seller.notes
        : ''),
    physicalLocation: extra.physicalLocation || '',
    verificationTier: extra.verificationTier || 'BASIC',
    stallPhoto: extra.stallPhoto || '',
    ninOrId: extra.ninOrId || '',
    bankName: extra.bankName || '',
    accountNumber: extra.accountNumber || '',
    accountName: extra.accountName || '',
  };
}

export interface AuditLogItem {
  id: string;
  timestamp: string;
  action: string;
  actor: string;
  entityType: string;
  entityId?: string;
  details: string;
}

const auditLogs: AuditLogItem[] = [];

function recordAudit(
  action: string,
  actor: string,
  entityType: string,
  details: string,
  entityId?: string
) {
  const entry: AuditLogItem = {
    id: `audit-${Date.now()}-${Math.floor(Math.random() * 1000)}`,
    timestamp: new Date().toISOString(),
    action,
    actor: actor || 'system',
    entityType,
    entityId,
    details,
  };
  auditLogs.unshift(entry);
  if (auditLogs.length > 500) auditLogs.pop();
  return entry;
}

function verifyPickupPin(trackingCode: string | null | undefined, providedPin?: string): boolean {
  if (!providedPin || !trackingCode) return false;
  const cleanProvided = providedPin.trim().toUpperCase();
  const cleanTracking = trackingCode.trim().toUpperCase();
  const parts = cleanTracking.split('-');
  const pinSuffix = parts[parts.length - 1];
  return cleanProvided === pinSuffix || cleanProvided === cleanTracking;
}

export async function adminRoutes(fastify: FastifyInstance) {
  // Protect all admin routes except login, first-time setup, and public vendor application
  fastify.addHook('onRequest', async (request, reply) => {
    const path = request.url.split('?')[0];
    if (
      path === '/api/v1/admin/login' ||
      path === '/api/v1/admin/setup-status' ||
      path === '/api/v1/admin/setup' ||
      path === '/api/v1/sellers/apply'
    ) {
      return;
    }
    await authenticateStaff(request, reply);
  });

  // 0A. Check if initial admin account setup is needed
  fastify.get('/api/v1/admin/setup-status', async (_request, reply) => {
    const count = await prisma.staffProfile.count();
    return reply.send({ needsSetup: count === 0 });
  });

  // 0B. First-Time Admin Setup (only allowed when 0 StaffProfile rows exist)
  fastify.post(
    '/api/v1/admin/setup',
    { preHandler: [rateLimitAuthPw] },
    async (request, reply) => {
      const { email, fullName, password } = (request.body as {
        email?: string;
        fullName?: string;
        password?: string;
      }) || {};

      if (!email || !fullName || !password || password.length < 8) {
        return reply.status(400).send({
          error: 'Valid email, full name, and password (min 8 characters) are required',
        });
      }

      const existingCount = await prisma.staffProfile.count();
      if (existingCount > 0) {
        return reply.status(403).send({
          error: 'Initial setup already completed. Please sign in.',
        });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const staff = await prisma.staffProfile.create({
        data: {
          email: normalizedEmail,
          fullName: fullName.trim(),
          passwordHash: hashPassword(password),
          role: 'ADMIN',
        },
      });

      const token = fastify.jwt.sign(
        { sub: staff.id, email: staff.email, role: staff.role },
        { expiresIn: '7d' }
      );

      recordAudit(
        'ADMIN_SETUP',
        staff.email,
        'SYSTEM',
        `Initial Admin account created for ${staff.email}`,
        staff.id
      );

      return reply.status(201).send({
        token,
        user: {
          id: staff.id,
          email: staff.email,
          name: staff.fullName,
          role: staff.role,
        },
      });
    }
  );

  // 0C. Staff & Admin Login (PostgreSQL StaffProfile + rate-limited)
  fastify.post(
    '/api/v1/admin/login',
    { preHandler: [rateLimitAuthPw] },
    async (request, reply) => {
      const { email, password } = (request.body as {
        email?: string;
        password?: string;
      }) || {};
      if (!email || !password) {
        return reply.status(400).send({ error: 'Email and password are required' });
      }

      const normalizedEmail = email.toLowerCase().trim();
      const staff = await prisma.staffProfile.findUnique({
        where: { email: normalizedEmail },
      });

      if (!staff || !staff.passwordHash || !verifyPassword(password, staff.passwordHash)) {
        return reply.status(401).send({ error: 'Invalid email or password' });
      }

      const token = fastify.jwt.sign(
        { sub: staff.id, email: staff.email, role: staff.role },
        { expiresIn: '7d' }
      );

      return reply.send({
        token,
        user: {
          id: staff.id,
          email: staff.email,
          name: staff.fullName,
          role: staff.role,
        },
      });
    }
  );

  // 0D. Team Management: List Staff Members
  fastify.get('/api/v1/admin/staff', async (_request, reply) => {
    const members = await prisma.staffProfile.findMany({
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'asc' },
    });
    return reply.send({ data: members });
  });

  // 0E. Team Management: Invite / Create Staff Member (ADMIN only)
  fastify.post('/api/v1/admin/staff', async (request, reply) => {
    if ((request as any).user?.role !== 'ADMIN') {
      return reply.status(403).send({ error: 'Only Admins can invite team members' });
    }

    const { email, fullName, password, role = 'STAFF' } = (request.body as {
      email?: string;
      fullName?: string;
      password?: string;
      role?: 'ADMIN' | 'STAFF';
    }) || {};

    if (!email || !fullName || !password || password.length < 8) {
      return reply.status(400).send({
        error: 'Email, full name, and temporary password (min 8 chars) are required',
      });
    }

    const normalizedEmail = email.toLowerCase().trim();
    const existing = await prisma.staffProfile.findUnique({
      where: { email: normalizedEmail },
    });
    if (existing) {
      return reply.status(409).send({ error: 'A team member with this email already exists' });
    }

    const staffRole = role === 'ADMIN' ? 'ADMIN' : 'STAFF';
    const created = await prisma.staffProfile.create({
      data: {
        email: normalizedEmail,
        fullName: fullName.trim(),
        passwordHash: hashPassword(password),
        role: staffRole,
      },
      select: {
        id: true,
        email: true,
        fullName: true,
        role: true,
        createdAt: true,
      },
    });

    emailService
      .sendStaffInviteEmail({
        to: created.email,
        fullName: created.fullName,
        role: created.role,
        tempPassword: password,
      })
      .catch(() => {});

    recordAudit(
      'STAFF_INVITED',
      (request as any).user?.email || 'admin',
      'SYSTEM',
      `Invited ${created.fullName} (${created.email}) as ${created.role}`,
      created.id
    );

    return reply.status(201).send({ data: created });
  });

  // 0F. Team Management: Remove Staff Member (ADMIN only)
  fastify.delete('/api/v1/admin/staff/:id', async (request, reply) => {
    if ((request as any).user?.role !== 'ADMIN') {
      return reply.status(403).send({ error: 'Only Admins can remove team members' });
    }

    const { id } = request.params as { id: string };
    if (id === (request as any).user?.id) {
      return reply.status(400).send({ error: 'You cannot remove your own account while signed in' });
    }

    await prisma.staffProfile.delete({ where: { id } });
    invalidateStaffCache(id);

    recordAudit(
      'STAFF_REMOVED',
      (request as any).user?.email || 'admin',
      'SYSTEM',
      `Removed team member ${id}`,
      id
    );

    return reply.send({ message: 'Team member removed' });
  });

  // 1. Dashboard KPI Metrics
  fastify.get('/api/v1/admin/metrics', async () => {
    const [
      activeRequests,
      pendingReviews,
      offersReady,
      totalSellers,
      completedDeals,
    ] = await Promise.all([
      prisma.buyerRequest.count({
        where: { status: { in: ['OPEN', 'BROADCASTED', 'OFFERS_READY'] } },
      }),
      prisma.offer.count({
        where: { reviewStatus: ReviewStatus.PENDING_REVIEW },
      }),
      prisma.buyerRequest.count({
        where: { status: 'OFFERS_READY' },
      }),
      prisma.seller.count({
        where: { verificationStatus: 'VERIFIED' },
      }),
      prisma.dealOutcome.findMany({
        where: { status: 'SUCCESSFUL' },
        select: { finalAgreedPrice: true, commissionAmount: true },
      }),
    ]);

    const totalVolume = completedDeals.reduce(
      (sum, d) => sum + Number(d.finalAgreedPrice),
      0
    );
    const totalCommissions = completedDeals.reduce(
      (sum, d) => sum + Number(d.commissionAmount),
      0
    );

    return {
      activeRequests,
      pendingReviews,
      offersReady,
      totalSellers,
      totalVolume,
      totalCommissions,
      completedDealsCount: completedDeals.length,
    };
  });

  // 2. Requests Board
  fastify.get('/api/v1/admin/requests', async (request) => {
    const query = request.query as { category?: string; status?: string };
    const where: any = {};
    if (query.category && query.category !== 'ALL') where.category = query.category;
    if (query.status && query.status !== 'ALL') where.status = query.status;

    const requests = await prisma.buyerRequest.findMany({
      where,
      include: {
        broadcasts: true,
        offers: {
          select: {
            id: true,
            reviewStatus: true,
            price: true,
            aiConfidenceScore: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    return {
      data: requests.map((r) => ({
        id: r.id,
        publicToken: r.publicToken,
        buyerName: r.buyerName,
        buyerPhone: r.buyerPhone,
        category: r.category,
        targetSpecs: r.targetSpecs,
        minBudget: Number(r.minBudget),
        maxBudget: Number(r.maxBudget),
        status: r.status,
        sellersBroadcasted: r.broadcasts.length,
        offersReceived: r.offers.length,
        pendingReviews: r.offers.filter(
          (o) => o.reviewStatus === ReviewStatus.PENDING_REVIEW
        ).length,
        expiresAt: r.expiresAt,
        createdAt: r.createdAt,
      })),
      count: requests.length,
    };
  });

  // 3. Human Review Queue
  fastify.get('/api/v1/admin/reviews', async () => {
    const pendingOffers = await prisma.offer.findMany({
      where: { reviewStatus: ReviewStatus.PENDING_REVIEW },
      include: {
        seller: {
          select: {
            id: true,
            businessName: true,
            contactName: true,
            whatsappNumber: true,
            notes: true,
          },
        },
        request: {
          select: {
            id: true,
            publicToken: true,
            buyerName: true,
            buyerPhone: true,
            category: true,
            maxBudget: true,
            targetSpecs: true,
          },
        },
        reviewTask: true,
        batch: {
          select: {
            rawMessages: true,
            rawAudioUrls: true,
            audioTranscript: true,
          },
        },
      },
      orderBy: { aiConfidenceScore: 'asc' },
    });

    const formattedReviews = pendingOffers.map((o) => ({
      id: o.id,
      requestId: o.requestId,
      requestToken: o.request?.publicToken || '',
      buyerName: o.request?.buyerName || 'Student',
      buyerPhone: o.request?.buyerPhone || '',
      category: o.request?.category || 'LAPTOPS',
      maxBudget: o.request ? Number(o.request.maxBudget) : 0,
      targetSpecs: o.request?.targetSpecs || {},
      sellerId: o.sellerId,
      sellerName: o.seller?.businessName || o.seller?.contactName || 'Vendor',
      sellerPhone: o.seller?.whatsappNumber || '',
      brand: o.brand,
      model: o.model,
      specs: (o.specs as any) || {},
      price: Number(o.price),
      conditionGrade: o.conditionGrade,
      cloudinaryPhotos: o.cloudinaryPhotos || [],
      aiConfidenceScore: o.aiConfidenceScore,
      flagReason: o.reviewTask?.flagReason || 'Requires staff verification',
      rawMessages: o.batch?.rawMessages || [],
      rawAudioUrls: o.batch?.rawAudioUrls || [],
      audioTranscript: o.batch?.audioTranscript || '',
      createdAt: o.createdAt.toISOString(),
    }));

    return { data: formattedReviews, count: formattedReviews.length };
  });

  // 4. Approve Offer & Publish to Student + Notify Seller & Student
  fastify.post('/api/v1/admin/reviews/:offerId/approve', async (request, reply) => {
    const { offerId } = request.params as { offerId: string };
    const body = (request.body as any) || {};

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: {
        seller: true,
        request: true,
      },
    });

    if (!offer) {
      return reply.status(404).send({ error: 'Offer not found' });
    }

    const finalPrice = body.price ? Number(body.price) : Number(offer.price);

    await prisma.$transaction([
      prisma.offer.update({
        where: { id: offerId },
        data: {
          reviewStatus: ReviewStatus.STAFF_APPROVED,
          isPublishedToBuyer: true,
          price: finalPrice,
          brand: body.brand || offer.brand,
          model: body.model || offer.model,
          conditionGrade: body.conditionGrade || offer.conditionGrade,
          specs: body.specs || offer.specs || undefined,
        },
      }),
      prisma.reviewTask.updateMany({
        where: { offerId, status: 'PENDING' },
        data: { status: 'RESOLVED', resolvedAt: new Date() },
      }),
      prisma.buyerRequest.update({
        where: { id: offer.requestId },
        data: { status: 'OFFERS_READY' },
      }),
    ]);

    const approveNotice =
      `✅ *HANDULAR OFFER APPROVED: #${offer.request?.publicToken || ''}*\n\n` +
      `Great news ${offer.seller?.contactName || offer.seller?.businessName || 'Partner'}!\n` +
      `Your offer for *${body.brand || offer.brand} ${body.model || offer.model}* (₦${finalPrice.toLocaleString()}) has been verified and published to the student!\n\n` +
      `We will notify you immediately once the student selects this offer.`;

    try {
      if (offer.seller?.telegramHandle) {
        await broadcastService.sendTelegramMessage(
          offer.seller.telegramHandle,
          approveNotice
        );
      }
      if (
        offer.seller?.whatsappNumber &&
        !offer.seller.whatsappNumber.startsWith('tg_')
      ) {
        await broadcastService.sendWhatsAppMessage(
          offer.seller.whatsappNumber,
          approveNotice
        );
      }
    } catch (msgErr) {
      console.warn('[Admin Review] Seller notification error on approve:', msgErr);
    }

    if (offer.request?.buyerEmail) {
      emailService
        .sendOfferApprovedEmail({
          to: offer.request.buyerEmail,
          buyerName: offer.request.buyerName,
          publicToken: offer.request.publicToken,
          deviceName: `${body.brand || offer.brand} ${body.model || offer.model}`,
          price: finalPrice,
        })
        .catch(() => {});
    }

    recordAudit(
      'OFFER_APPROVED',
      (request as any).user?.email || 'admin',
      'OFFER',
      `Approved offer ${body.brand || offer.brand} ${body.model || offer.model} (₦${finalPrice.toLocaleString()})`,
      offer.id
    );

    return reply.send({
      message: 'Offer approved and published to student comparison showcase',
      data: offer,
    });
  });

  // 5. Reject Offer & Notify Seller
  fastify.post('/api/v1/admin/reviews/:offerId/reject', async (request, reply) => {
    const { offerId } = request.params as { offerId: string };
    const { reason } = (request.body as { reason?: string }) || {};

    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: {
        seller: true,
        request: true,
      },
    });

    if (!offer) {
      return reply.status(404).send({ error: 'Offer not found' });
    }

    await prisma.$transaction([
      prisma.offer.update({
        where: { id: offerId },
        data: {
          reviewStatus: ReviewStatus.REJECTED,
          isPublishedToBuyer: false,
        },
      }),
      prisma.reviewTask.updateMany({
        where: { offerId, status: 'PENDING' },
        data: { status: 'DISMISSED', resolvedAt: new Date() },
      }),
    ]);

    const declineNotice =
      `⚠️ *HANDULAR OFFER UPDATE: #${offer.request?.publicToken || ''}*\n\n` +
      `Hello ${offer.seller?.contactName || offer.seller?.businessName || 'Partner'},\n` +
      `Your offer for *${offer.brand} ${offer.model}* has been reviewed by campus desk staff.\n\n` +
      `Status: *Not Approved*\n` +
      `Reason: ${reason || 'Does not match student criteria or device specifications'}\n\n` +
      `You are welcome to submit another unit or update your offer details.`;

    try {
      if (offer.seller?.telegramHandle) {
        await broadcastService.sendTelegramMessage(
          offer.seller.telegramHandle,
          declineNotice
        );
      }
      if (
        offer.seller?.whatsappNumber &&
        !offer.seller.whatsappNumber.startsWith('tg_')
      ) {
        await broadcastService.sendWhatsAppMessage(
          offer.seller.whatsappNumber,
          declineNotice
        );
      }
    } catch (msgErr) {
      console.warn('[Admin Review] Seller notification error on reject:', msgErr);
    }

    recordAudit(
      'OFFER_DECLINED',
      (request as any).user?.email || 'admin',
      'OFFER',
      `Declined offer ${offer.brand} ${offer.model} - Reason: ${reason || 'Rejected by staff'}`,
      offer.id
    );

    return reply.send({
      message: 'Offer declined and seller notified',
      data: offer,
    });
  });

  // 6A. Public Self-Serve Vendor Application (creates PENDING vendor)
  fastify.post(
    '/api/v1/sellers/apply',
    { preHandler: [rateLimitAuthPw] },
    async (request, reply) => {
      const parseResult = CreateSellerSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parseResult.error.errors,
        });
      }

      const data = parseResult.data;
      try {
        const seller = await prisma.seller.create({
          data: {
            businessName: data.businessName,
            contactName: data.contactName,
            whatsappNumber: data.whatsappNumber,
            telegramHandle: data.telegramHandle,
            categories: data.categories,
            notes: packSellerExtra(data),
            verificationStatus: 'PENDING',
          },
        });

        recordAudit(
          'VENDOR_APPLIED',
          data.whatsappNumber,
          'VENDOR',
          `Vendor application submitted by ${seller.businessName}`,
          seller.id
        );

        return reply.status(201).send({
          message: 'Application submitted! Our campus team will review and verify your store.',
          data: unpackSeller(seller),
        });
      } catch (err: any) {
        return reply.status(400).send({ error: err.message });
      }
    }
  );

  // 6B. Admin Add Seller directly (VERIFIED)
  fastify.post('/api/v1/admin/sellers', async (request, reply) => {
    const parseResult = CreateSellerSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation failed',
        details: parseResult.error.errors,
      });
    }

    const data = parseResult.data;
    try {
      const seller = await prisma.seller.create({
        data: {
          businessName: data.businessName,
          contactName: data.contactName,
          whatsappNumber: data.whatsappNumber,
          telegramHandle: data.telegramHandle,
          categories: data.categories,
          notes: packSellerExtra(data),
          verificationStatus: 'VERIFIED',
        },
      });

      recordAudit(
        'VENDOR_CREATED',
        (request as any).user?.email || 'admin',
        'VENDOR',
        `Added verified vendor ${seller.businessName} (${data.physicalLocation || 'Campus'})`,
        seller.id
      );

      return reply.status(201).send({
        message: 'Seller onboarded successfully',
        data: unpackSeller(seller),
      });
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // 7. Get All Sellers
  fastify.get('/api/v1/admin/sellers', async () => {
    const sellers = await prisma.seller.findMany({
      orderBy: { createdAt: 'desc' },
    });
    return { data: sellers.map(unpackSeller), count: sellers.length };
  });

  // 7B. Approve or Suspend Seller
  fastify.post('/api/v1/admin/sellers/:id/approve', async (request, reply) => {
    const { id } = request.params as { id: string };
    const seller = await prisma.seller.update({
      where: { id },
      data: { verificationStatus: 'VERIFIED' },
    });

    if (seller.telegramHandle) {
      broadcastService
        .sendTelegramMessage(
          seller.telegramHandle,
          `✅ *Your Handular Vendor Account is Verified!*\n\nYou will now receive live campus buyer requests for *${seller.categories.join(', ')}*.`
        )
        .catch(() => {});
    }

    recordAudit(
      'VENDOR_APPROVED',
      (request as any).user?.email || 'admin',
      'VENDOR',
      `Approved vendor ${seller.businessName}`,
      seller.id
    );

    return reply.send({ message: 'Vendor approved', data: unpackSeller(seller) });
  });

  fastify.post('/api/v1/admin/sellers/:id/reject', async (request, reply) => {
    const { id } = request.params as { id: string };
    const seller = await prisma.seller.update({
      where: { id },
      data: { verificationStatus: 'SUSPENDED' },
    });

    recordAudit(
      'VENDOR_SUSPENDED',
      (request as any).user?.email || 'admin',
      'VENDOR',
      `Suspended/rejected vendor ${seller.businessName}`,
      seller.id
    );

    return reply.send({ message: 'Vendor suspended', data: unpackSeller(seller) });
  });

  // 8. Update Seller Details
  fastify.patch('/api/v1/admin/sellers/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    const body = (request.body as any) || {};

    try {
      const existing = await prisma.seller.findUnique({ where: { id } });
      if (!existing) {
        return reply.status(404).send({ error: 'Seller not found' });
      }

      let extra: SellerExtraInfo = {};
      if (existing.notes) {
        try {
          if (existing.notes.startsWith('{') && existing.notes.endsWith('}')) {
            extra = JSON.parse(existing.notes);
          } else {
            extra = { notes: existing.notes };
          }
        } catch {
          extra = { notes: existing.notes };
        }
      }

      if (body.physicalLocation !== undefined) extra.physicalLocation = body.physicalLocation;
      if (body.verificationTier !== undefined) extra.verificationTier = body.verificationTier;
      if (body.stallPhoto !== undefined) extra.stallPhoto = body.stallPhoto;
      if (body.ninOrId !== undefined) extra.ninOrId = body.ninOrId;
      if (body.bankName !== undefined) extra.bankName = body.bankName;
      if (body.accountNumber !== undefined) extra.accountNumber = body.accountNumber;
      if (body.accountName !== undefined) extra.accountName = body.accountName;
      if (body.notes !== undefined) extra.notes = body.notes;

      const updateData: any = {};
      if (body.businessName !== undefined) updateData.businessName = body.businessName;
      if (body.contactName !== undefined) updateData.contactName = body.contactName;
      if (body.whatsappNumber !== undefined) updateData.whatsappNumber = body.whatsappNumber;
      if (body.telegramHandle !== undefined) updateData.telegramHandle = body.telegramHandle;
      if (body.verificationStatus !== undefined) updateData.verificationStatus = body.verificationStatus;
      if (body.categories !== undefined) updateData.categories = body.categories;
      updateData.notes = JSON.stringify(extra);

      const seller = await prisma.seller.update({
        where: { id },
        data: updateData,
      });

      recordAudit(
        'VENDOR_UPDATED',
        (request as any).user?.email || 'admin',
        'VENDOR',
        `Updated vendor profile for ${seller.businessName}`,
        seller.id
      );

      return reply.send({
        message: 'Seller updated successfully',
        data: unpackSeller(seller),
      });
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // 8.2. Delete Seller & Clean Up Cloudinary Folder
  fastify.delete('/api/v1/admin/sellers/:id', async (request, reply) => {
    const { id } = request.params as { id: string };
    await mediaService.deleteFolder(`handular/vendors/${id}`).catch(() => {});
    await prisma.seller.delete({ where: { id } });

    recordAudit(
      'VENDOR_DELETED',
      (request as any).user?.email || 'admin',
      'VENDOR',
      `Removed vendor ${id} and cleaned up Cloudinary folder`,
      id
    );

    return reply.send({ message: 'Seller and media deleted successfully' });
  });

  // 8.5. Audit Logs
  fastify.get('/api/v1/admin/audit-logs', async () => {
    return { data: auditLogs, count: auditLogs.length };
  });

  // 9. Manual Re-broadcast to Sellers
  fastify.post('/api/v1/admin/requests/:id/broadcast', async (request, reply) => {
    const { id } = request.params as { id: string };
    try {
      const result = await broadcastService.broadcastRequest(id);
      recordAudit(
        'REQUEST_REBROADCAST',
        (request as any).user?.email || 'admin',
        'REQUEST',
        `Re-broadcasted request to ${result.broadcastedCount} campus vendors`,
        id
      );
      return reply.send({
        message: `Broadcasted to ${result.broadcastedCount} campus sellers`,
        data: result,
      });
    } catch (err: any) {
      return reply.status(400).send({ error: err.message });
    }
  });

  // 10. Deep Review Payload for Single Offer
  fastify.get('/api/v1/admin/reviews/:offerId', async (request, reply) => {
    const { offerId } = request.params as { offerId: string };
    const offer = await prisma.offer.findUnique({
      where: { id: offerId },
      include: {
        seller: true,
        request: true,
        batch: true,
        reviewTask: true,
      },
    });
    if (!offer) {
      return reply.status(404).send({ error: 'Offer not found' });
    }
    return { data: offer };
  });

  // 11. Deal Outcomes Ledger
  fastify.get('/api/v1/admin/deals', async () => {
    const deals = await prisma.dealOutcome.findMany({
      include: {
        offer: {
          include: {
            seller: true,
            request: true,
          },
        },
      },
      orderBy: { createdAt: 'desc' },
      take: 50,
    });

    const formatted = deals.map((d) => {
      let uiStatus: string = d.status;
      if (d.status === 'IN_PROGRESS' && d.notes?.startsWith('[INSPECTION]')) {
        uiStatus = 'INSPECTION';
      }
      return {
        id: d.id,
        offerId: d.offerId,
        finalAgreedPrice: Number(d.finalAgreedPrice),
        commissionAmount: Number(d.commissionAmount),
        status: uiStatus,
        dbStatus: d.status,
        disputeReason: d.status === 'DISPUTED' ? d.notes : undefined,
        notes: d.notes,
        studentFeedback: d.studentFeedback,
        sellerRating: d.sellerRating,
        closedAt: d.closedAt,
        createdAt: d.createdAt,
        offer: {
          ...d.offer,
          price: Number(d.offer.price),
          seller: d.offer.seller ? unpackSeller(d.offer.seller) : null,
        },
      };
    });

    return { data: formatted, count: formatted.length };
  });

  // 11.5. Update Deal Stage (Requires Pickup PIN when completing)
  fastify.patch('/api/v1/admin/deals/:id/stage', async (request, reply) => {
    const { id } = request.params as { id: string };
    const { stage, disputeReason, pickupPin } = (request.body as {
      stage: 'IN_PROGRESS' | 'INSPECTION' | 'SUCCESSFUL' | 'COMPLETED' | 'DISPUTED' | 'CANCELLED';
      disputeReason?: string;
      pickupPin?: string;
    }) || {};

    if (!stage) {
      return reply.status(400).send({ error: 'Stage is required' });
    }

    const deal = await prisma.dealOutcome.findUnique({
      where: { id },
      include: {
        offer: {
          include: { seller: true, request: true },
        },
      },
    });

    if (!deal) {
      return reply.status(404).send({ error: 'Deal not found' });
    }

    // Verify student pickup PIN before marking a deal as completed
    if (stage === 'SUCCESSFUL' || stage === 'COMPLETED') {
      if (!verifyPickupPin(deal.offer.request?.trackingCode, pickupPin)) {
        return reply.status(400).send({
          error: 'Valid 4-digit student pickup PIN is required to complete this deal.',
        });
      }
    }

    let dbStatus: any = 'IN_PROGRESS';
    let notes = deal.notes || '';
    let closedAt: Date | null = deal.closedAt;

    if (stage === 'INSPECTION') {
      dbStatus = 'IN_PROGRESS';
      notes = `[INSPECTION] Device checked in at campus hub desk`;
    } else if (stage === 'SUCCESSFUL' || stage === 'COMPLETED') {
      dbStatus = 'SUCCESSFUL';
      closedAt = new Date();
      notes = `[COMPLETED] Handover PIN verified & deal completed`;
    } else if (stage === 'DISPUTED') {
      dbStatus = 'DISPUTED';
      notes = disputeReason || 'Device defect reported during inspection';
    } else if (stage === 'CANCELLED') {
      dbStatus = 'CANCELLED';
      closedAt = new Date();
      notes = disputeReason || 'Deal cancelled';
    }

    const updated = await prisma.dealOutcome.update({
      where: { id },
      data: { status: dbStatus, notes, closedAt },
    });

    if (stage === 'SUCCESSFUL' || stage === 'COMPLETED') {
      await prisma.$transaction([
        prisma.buyerRequest.update({
          where: { id: deal.offer.requestId },
          data: { status: 'CLOSED_WON' },
        }),
        prisma.seller.update({
          where: { id: deal.offer.sellerId },
          data: { completedDeals: { increment: 1 } },
        }),
      ]);
    } else if (stage === 'CANCELLED') {
      await prisma.buyerRequest.update({
        where: { id: deal.offer.requestId },
        data: { status: 'CLOSED_LOST' },
      });
    }

    recordAudit(
      `DEAL_${stage}`,
      (request as any).user?.email || 'admin',
      'OFFER',
      `Deal #${deal.offer?.request?.publicToken || id} moved to ${stage}${disputeReason ? `: ${disputeReason}` : ''}`,
      id
    );

    return reply.send({
      message: `Deal stage updated to ${stage}`,
      data: { ...updated, status: stage },
    });
  });

  // 12. Complete Deal & Notify Vendor (Requires Pickup PIN)
  const completeDealHandler = async (request: any, reply: any) => {
    const { id } = request.params as { id: string };
    const { studentFeedback, sellerRating, notes, pickupPin } = (request.body as {
      studentFeedback?: string;
      sellerRating?: number;
      notes?: string;
      pickupPin?: string;
    }) || {};

    const deal = await prisma.dealOutcome.findUnique({
      where: { id },
      include: {
        offer: {
          include: {
            seller: true,
            request: true,
          },
        },
      },
    });

    if (!deal) {
      return reply.status(404).send({ error: 'Deal outcome record not found' });
    }

    if (!verifyPickupPin(deal.offer.request?.trackingCode, pickupPin)) {
      return reply.status(400).send({
        error: 'Valid 4-digit student pickup PIN is required to complete this deal.',
      });
    }

    if (deal.status === 'SUCCESSFUL') {
      return reply.status(400).send({ error: 'Deal is already completed' });
    }

    const [updatedDeal, , updatedSeller] = await prisma.$transaction([
      prisma.dealOutcome.update({
        where: { id },
        data: {
          status: 'SUCCESSFUL',
          studentFeedback: studentFeedback || 'Device verified at campus handover',
          sellerRating: sellerRating || 5,
          notes: notes || 'Verified and completed by campus desk',
          closedAt: new Date(),
        },
      }),
      prisma.buyerRequest.update({
        where: { id: deal.offer.requestId },
        data: { status: 'CLOSED_WON' },
      }),
      prisma.seller.update({
        where: { id: deal.offer.sellerId },
        data: {
          completedDeals: { increment: 1 },
        },
      }),
    ]);

    const agreedPrice = Number(deal.finalAgreedPrice);
    const commission = Number(deal.commissionAmount);

    const completionText =
      `✅ *DEAL COMPLETED!*\n\n` +
      `Campus handover for request #${deal.offer.request.publicToken} has been verified!\n\n` +
      `📦 *Device:* ${deal.offer.brand} ${deal.offer.model}\n` +
      `💵 *Agreed Price:* ₦${agreedPrice.toLocaleString()}\n` +
      `🤝 *Handular Vendor Fee:* ₦${commission.toLocaleString()}\n\n` +
      `⭐ *Total Completed Deals:* ${updatedSeller.completedDeals}\n` +
      `Thank you for being a verified Handular campus partner!`;

    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (deal.offer.seller?.telegramHandle && botToken) {
      fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: deal.offer.seller.telegramHandle,
          text: completionText,
          parse_mode: 'Markdown',
        }),
      }).catch((e) => console.warn('Deal complete Telegram error:', e));
    }

    const evoUrl = process.env.EVOLUTION_API_URL;
    const evoKey = process.env.EVOLUTION_API_KEY;
    const instance = process.env.EVOLUTION_INSTANCE_NAME || 'handular-bot';
    if (
      deal.offer.seller?.whatsappNumber &&
      !deal.offer.seller.whatsappNumber.startsWith('tg_') &&
      evoUrl &&
      evoKey
    ) {
      const cleanPhone = deal.offer.seller.whatsappNumber.replace(/[^0-9]/g, '');
      fetch(`${evoUrl}/message/sendText/${instance}`, {
        method: 'POST',
        headers: {
          apikey: evoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          number: cleanPhone,
          text: completionText,
        }),
      }).catch((e) => console.warn('Deal complete WhatsApp error:', e));
    }

    return reply.send({
      message: 'Deal completed and recorded successfully!',
      deal: {
        id: updatedDeal.id,
        publicToken: deal.offer.request.publicToken,
        agreedPrice,
        commission,
        status: 'SUCCESSFUL',
        closedAt: updatedDeal.closedAt,
      },
      seller: {
        id: updatedSeller.id,
        businessName: updatedSeller.businessName,
        completedDeals: updatedSeller.completedDeals,
      },
    });
  };

  fastify.post('/api/v1/admin/deals/:id/complete', completeDealHandler);
  fastify.patch('/api/v1/admin/deals/:id/complete', completeDealHandler);
}
