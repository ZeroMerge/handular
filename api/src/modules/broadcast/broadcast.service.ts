import { ChannelType, BroadcastStatus } from '@prisma/client';
import { prisma } from '../common/prisma';

export class BroadcastService {
  /**
   * Broadcast a buyer request to matching verified campus sellers
   */
  async broadcastRequest(requestId: string): Promise<{
    broadcastedCount: number;
    sellers: { id: string; name: string; channel: string }[];
  }> {
    const request = await prisma.buyerRequest.findFirst({
      where: {
        OR: [{ id: requestId }, { publicToken: requestId }],
      },
    });

    if (!request) {
      throw new Error(`Request ${requestId} not found`);
    }

    // Find only VERIFIED sellers matching this product category
    const matchingSellers = await prisma.seller.findMany({
      where: {
        verificationStatus: 'VERIFIED',
        categories: { has: request.category },
      },
    });

    if (matchingSellers.length === 0) {
      return { broadcastedCount: 0, sellers: [] };
    }

    const specs = (request.targetSpecs as any) || {};
    const broadcastText =
      `⚡ *NEW HANDULAR BUYER REQUEST: #${request.publicToken}*\n` +
      `📦 Category: *${request.category}*\n` +
      `🎯 Target: *${specs.brand || 'Any Brand'}* (${specs.useCase || 'General Campus Use'})\n` +
      `💰 Budget: Up to *₦${Number(request.maxBudget).toLocaleString()}*\n` +
      `${specs.notes ? `📝 Buyer Notes: "${specs.notes}"\n` : ''}\n` +
      `👉 Reply directly to this bot with your device specs, condition, and asking price (₦) to submit an offer!`;

    const broadcastResults = [];

    for (const seller of matchingSellers) {
      let telegramSuccess = false;
      let whatsappSuccess = false;

      if (seller.telegramHandle) {
        telegramSuccess = await this.sendTelegramMessage(
          seller.telegramHandle,
          broadcastText
        );
      }

      if (seller.whatsappNumber && !seller.whatsappNumber.startsWith('tg_')) {
        whatsappSuccess = await this.sendWhatsAppMessage(
          seller.whatsappNumber,
          broadcastText
        );
      }

      const channel =
        whatsappSuccess && telegramSuccess
          ? ChannelType.WHATSAPP
          : whatsappSuccess
          ? ChannelType.WHATSAPP
          : ChannelType.TELEGRAM;

      await prisma.requestBroadcast.upsert({
        where: {
          requestId_sellerId: {
            requestId: request.id,
            sellerId: seller.id,
          },
        },
        create: {
          requestId: request.id,
          sellerId: seller.id,
          channel,
          status:
            telegramSuccess || whatsappSuccess
              ? BroadcastStatus.SENT
              : BroadcastStatus.DELIVERED,
          sentAt: new Date(),
        },
        update: {
          status:
            telegramSuccess || whatsappSuccess
              ? BroadcastStatus.SENT
              : BroadcastStatus.DELIVERED,
          sentAt: new Date(),
        },
      });

      broadcastResults.push({
        id: seller.id,
        name: seller.businessName,
        channel,
      });
    }

    await prisma.buyerRequest.update({
      where: { id: request.id },
      data: { status: 'BROADCASTED' },
    });

    return {
      broadcastedCount: broadcastResults.length,
      sellers: broadcastResults,
    };
  }

  public async sendWhatsAppMessage(phone: string, text: string): Promise<boolean> {
    const evoUrl = process.env.EVOLUTION_API_URL;
    const evoKey = process.env.EVOLUTION_API_KEY;
    const instance = process.env.EVOLUTION_INSTANCE_NAME || 'handular-bot';

    if (!evoUrl || !evoKey) {
      return false;
    }

    try {
      const cleanPhone = phone.replace(/[^0-9]/g, '');
      const res = await fetch(`${evoUrl}/message/sendText/${instance}`, {
        method: 'POST',
        headers: {
          apikey: evoKey,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          number: cleanPhone,
          text,
        }),
      });
      return res.ok;
    } catch (err) {
      console.warn(`WhatsApp dispatch error for ${phone}:`, err);
      return false;
    }
  }

  public async sendTelegramMessage(
    chatIdOrUsername: string,
    text: string
  ): Promise<boolean> {
    const botToken = process.env.TELEGRAM_BOT_TOKEN;

    if (!botToken || botToken === 'local-telegram-token') {
      return false;
    }

    try {
      const res = await fetch(
        `https://api.telegram.org/bot${botToken}/sendMessage`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: chatIdOrUsername,
            text,
            parse_mode: 'Markdown',
          }),
        }
      );
      return res.ok;
    } catch (err) {
      console.warn(`Telegram dispatch error for ${chatIdOrUsername}:`, err);
      return false;
    }
  }
}

export const broadcastService = new BroadcastService();
