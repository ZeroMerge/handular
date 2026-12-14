import { FastifyInstance } from 'fastify';
import { ProductCategory, RequestStatus } from '@prisma/client';
import { z } from 'zod';
import crypto from 'crypto';
import { broadcastService } from '../broadcast/broadcast.service';
import { prisma } from '../common/prisma';
import { emailService } from '../email/email.service';
import { authenticateStudent } from '../../plugins/auth';
import { createRateLimiter } from '../../plugins/rate-limit';

const rateLimitRequests = createRateLimiter('create_request', 10, 15 * 60 * 1000);

const CreateRequestSchema = z.object({
  buyerName: z.string().min(2),
  buyerPhone: z.string().min(10),
  buyerEmail: z.string().email().optional(),
  category: z.enum(['LAPTOPS', 'PHONES', 'ACCESSORIES']),
  brand: z.string().optional().default('any'),
  useCase: z.string().optional().default('general'),
  minBudget: z.number().optional().default(150000),
  maxBudget: z.number().min(50000),
  preferredSpecs: z.string().optional(),
  chatSessionId: z.string().optional(),
});

function generateToken(): string {
  const chars = '23456789ABCDEFGHJKLMNPQRSTUVWXYZ';
  let token = 'REQ-';
  for (let i = 0; i < 10; i++) {
    token += chars.charAt(crypto.randomInt(0, chars.length));
  }
  return token;
}

export async function requestRoutes(fastify: FastifyInstance) {
  // 1. Submit a new device request (Authenticated Student + Rate-Limited)
  fastify.post(
    '/api/v1/requests',
    { preHandler: [authenticateStudent, rateLimitRequests] },
    async (request, reply) => {
      const parseResult = CreateRequestSchema.safeParse(request.body);
      if (!parseResult.success) {
        return reply.status(400).send({
          error: 'Validation failed',
          details: parseResult.error.errors,
        });
      }

      const studentId = request.user!.id;
      const {
        buyerName,
        buyerPhone,
        buyerEmail,
        category,
        brand,
        useCase,
        minBudget,
        maxBudget,
        preferredSpecs,
      } = parseResult.data;

      // Cap active open requests per student to prevent vendor spam
      const activeCount = await prisma.buyerRequest.count({
        where: {
          studentId,
          status: { in: ['OPEN', 'BROADCASTED', 'OFFERS_READY'] },
          expiresAt: { gt: new Date() },
        },
      });
      if (activeCount >= 5) {
        return reply.status(429).send({
          error: 'You already have 5 active requests. Please wait for them to complete or expire.',
        });
      }

      let publicToken = generateToken();
      while (await prisma.buyerRequest.findUnique({ where: { publicToken } })) {
        publicToken = generateToken();
      }

      const pin = crypto.randomInt(1000, 10000).toString();
      const trackingCode = `${publicToken}-${pin}`;

      const newRequest = await prisma.buyerRequest.create({
        data: {
          publicToken,
          trackingCode,
          chatSessionId: parseResult.data.chatSessionId || undefined,
          studentId,
          buyerName,
          buyerPhone,
          buyerEmail: buyerEmail || request.user?.email,
          category: category as ProductCategory,
          targetSpecs: {
            brand,
            useCase,
            notes: preferredSpecs || '',
          },
          minBudget,
          maxBudget,
          status: RequestStatus.BROADCASTED,
          expiresAt: new Date(Date.now() + 24 * 60 * 60 * 1000),
        },
      });

      if (parseResult.data.chatSessionId) {
        await prisma.chatSession
          .updateMany({
            where: { id: parseResult.data.chatSessionId, studentId },
            data: {
              trackingCode,
              status: 'SOURCING',
              title:
                brand && brand !== 'any'
                  ? `${brand} (${useCase})`
                  : `${category} (${useCase})`,
            },
          })
          .catch(() => {});
      }

      const broadcastResult = await broadcastService.broadcastRequest(newRequest.id);

      return reply.status(201).send({
        message: 'Request broadcasted successfully to verified campus sellers',
        data: {
          id: newRequest.id,
          publicToken: newRequest.publicToken,
          trackingCode: newRequest.trackingCode,
          status: newRequest.status,
          sellersBroadcasted: broadcastResult.broadcastedCount,
          expiresAt: newRequest.expiresAt,
          offersUrl: `/offers/${newRequest.publicToken}`,
        },
      });
    }
  );

  // 2. Get Request Details by public token (Owner only)
  fastify.get(
    '/api/v1/requests/:token',
    { preHandler: [authenticateStudent] },
    async (request, reply) => {
      const { token } = request.params as { token: string };

      const reqRecord = await prisma.buyerRequest.findUnique({
        where: { publicToken: token },
        include: {
          broadcasts: {
            include: {
              seller: {
                select: { businessName: true, rating: true, completedDeals: true },
              },
            },
          },
        },
      });

      if (!reqRecord) {
        return reply.status(404).send({ error: 'Request not found' });
      }

      if (reqRecord.studentId && reqRecord.studentId !== request.user!.id) {
        return reply.status(403).send({ error: 'Access denied for this request' });
      }

      return { data: reqRecord };
    }
  );

  // 3. Get Curated Offers for Student Showcase (Owner only)
  fastify.get(
    '/api/v1/offers/:token',
    { preHandler: [authenticateStudent] },
    async (request, reply) => {
      const { token } = request.params as { token: string };

      const reqRecord = await prisma.buyerRequest.findUnique({
        where: { publicToken: token },
        include: {
          offers: {
            where: { isPublishedToBuyer: true },
            include: {
              seller: {
                select: {
                  id: true,
                  businessName: true,
                  rating: true,
                  completedDeals: true,
                },
              },
            },
            orderBy: { price: 'asc' },
          },
        },
      });

      if (!reqRecord) {
        return reply.status(404).send({ error: 'Request not found' });
      }

      if (reqRecord.studentId && reqRecord.studentId !== request.user!.id) {
        return reply.status(403).send({ error: 'Access denied for this request' });
      }

      return {
        request: {
          id: reqRecord.id,
          publicToken: reqRecord.publicToken,
          trackingCode: reqRecord.trackingCode,
          buyerName: reqRecord.buyerName,
          category: reqRecord.category,
          targetSpecs: reqRecord.targetSpecs,
          maxBudget: reqRecord.maxBudget,
          status: reqRecord.status,
        },
        offers: reqRecord.offers,
        count: reqRecord.offers.length,
      };
    }
  );

  // 4. Student Selects an Offer (Owner only)
  fastify.post(
    '/api/v1/offers/:token/select',
    { preHandler: [authenticateStudent] },
    async (request, reply) => {
      const { token } = request.params as { token: string };
      const { offerId } = (request.body as { offerId?: string }) || {};

      if (!offerId) {
        return reply.status(400).send({ error: 'offerId is required' });
      }

      const reqRecord = await prisma.buyerRequest.findUnique({
        where: { publicToken: token },
      });

      if (!reqRecord) {
        return reply.status(404).send({ error: 'Request not found' });
      }

      if (reqRecord.studentId && reqRecord.studentId !== request.user!.id) {
        return reply.status(403).send({ error: 'Access denied for this request' });
      }

      const offer = await prisma.offer.findUnique({
        where: { id: offerId },
      });

      if (!offer || offer.requestId !== reqRecord.id) {
        return reply.status(404).send({ error: 'Offer not found for this request' });
      }

      await prisma.$transaction([
        prisma.offer.update({
          where: { id: offerId },
          data: { isBuyerSelected: true },
        }),
        prisma.buyerRequest.update({
          where: { id: reqRecord.id },
          data: { status: RequestStatus.OFFER_SELECTED },
        }),
        prisma.dealOutcome.upsert({
          where: { offerId },
          update: {},
          create: {
            offerId,
            finalAgreedPrice: offer.price,
            commissionAmount: Number(offer.price) * 0.05,
            status: 'IN_PROGRESS',
          },
        }),
      ]);

      try {
        const seller = await prisma.seller.findUnique({
          where: { id: offer.sellerId },
        });
        if (seller) {
          const dealText =
            `🎯 *DEAL ACCEPTED BY BUYER!*\n\n` +
            `The student #${reqRecord.publicToken} has officially accepted your offer for:\n` +
            `📦 *Device:* ${offer.brand} ${offer.model}\n` +
            `💰 *Agreed Price:* ₦${Number(offer.price).toLocaleString()}\n\n` +
            `🤝 Deal matched! Campus ops is connecting you with the student for inspection and handover.`;

          const botToken = process.env.TELEGRAM_BOT_TOKEN;
          if (seller.telegramHandle && botToken && botToken !== 'local-telegram-token') {
            fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                chat_id: seller.telegramHandle,
                text: dealText,
                parse_mode: 'Markdown',
              }),
            }).catch((err) => console.warn('Deal Telegram notify error:', err));
          }

          const evoUrl = process.env.EVOLUTION_API_URL;
          const evoKey = process.env.EVOLUTION_API_KEY;
          const instance = process.env.EVOLUTION_INSTANCE_NAME || 'handular-bot';
          if (
            seller.whatsappNumber &&
            !seller.whatsappNumber.startsWith('tg_') &&
            evoUrl &&
            evoKey
          ) {
            const cleanPhone = seller.whatsappNumber.replace(/[^0-9]/g, '');
            fetch(`${evoUrl}/message/sendText/${instance}`, {
              method: 'POST',
              headers: {
                apikey: evoKey,
                'Content-Type': 'application/json',
              },
              body: JSON.stringify({
                number: cleanPhone,
                text: dealText,
              }),
            }).catch((err) => console.warn('Deal WhatsApp notify error:', err));
          }
        }
      } catch (notifyErr) {
        console.warn('Post-deal seller notify error:', notifyErr);
      }

      if (reqRecord.buyerEmail) {
        emailService
          .sendDealConfirmationEmail({
            to: reqRecord.buyerEmail,
            buyerName: reqRecord.buyerName,
            publicToken: reqRecord.publicToken,
            trackingCode: reqRecord.trackingCode,
            deviceName: `${offer.brand} ${offer.model}`,
            price: Number(offer.price),
          })
          .catch(() => {});
      }

      return {
        message:
          'Deal locked in successfully! Preparing physical inspection and campus handover.',
        deal: {
          publicToken: reqRecord.publicToken,
          offerId: offer.id,
          brand: offer.brand,
          model: offer.model,
          price: offer.price,
          status: 'OFFER_SELECTED',
        },
      };
    }
  );
}
