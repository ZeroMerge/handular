import crypto from 'crypto';
import { BatchStatus, ReviewStatus, ChannelType } from '@prisma/client';
import { aiService } from '../ai/ai.service';
import { mediaService } from '../media/media.service';
import { prisma } from '../common/prisma';

const DEBOUNCE_WINDOW_MS = 30 * 1000; // 30 seconds silence window

export class DebouncerService {
  /**
   * Fallback heuristic parser if AI API is unavailable or rate limited
   */
  private parseTextHeuristics(texts: string[]) {
    const full = texts.join(' ');

    let price = 0;
    const priceMatch = full.match(
      /(?:₦|NGN|N)?\s*([0-9]{1,3}(?:,[0-9]{3})+|[0-9]{2,3}k|[0-9]{5,7})/i
    );
    if (priceMatch) {
      const raw = priceMatch[1].toLowerCase().replace(/,/g, '');
      price = raw.endsWith('k')
        ? parseFloat(raw.replace('k', '')) * 1000
        : parseFloat(raw);
    }

    const brands = [
      'Apple',
      'HP',
      'Dell',
      'Lenovo',
      'Samsung',
      'Asus',
      'Acer',
      'Google',
      'Microsoft',
    ];
    let brand = 'Device';
    for (const b of brands) {
      if (new RegExp(`\\b${b}\\b`, 'i').test(full)) {
        brand = b;
        break;
      }
    }

    let model = 'Laptop';
    if (/macbook\s*(pro|air)?/i.test(full)) {
      const m = full.match(/macbook\s*(pro|air)?\s*(m1|m2|m3|[0-9]{4})?/i);
      model = m ? m[0] : 'MacBook Pro';
    } else if (/iphone\s*([0-9]{1,2}(?:\s*pro(?:\s*max)?)?)/i.test(full)) {
      const m = full.match(/iphone\s*([0-9]{1,2}(?:\s*pro(?:\s*max)?)?)/i);
      model = m ? m[0] : 'iPhone';
    } else if (/galaxy\s*s[0-9]{2}(?:\s*ultra)?/i.test(full)) {
      const m = full.match(/galaxy\s*s[0-9]{2}(?:\s*ultra)?/i);
      model = m ? m[0] : 'Galaxy S-Series';
    } else if (/elitebook|thinkpad|latitude|spectre|xps|envy/i.test(full)) {
      const m = full.match(
        /\b(elitebook|thinkpad|latitude|spectre|xps|envy)(?:\s*[0-9a-z]+)?/i
      );
      model = m ? m[0] : 'Ultrabook';
    }

    const ramMatch =
      full.match(/([0-9]{1,2})\s*gb\s*ram/i) ||
      full.match(/\b([0-9]{1,2})\s*gb\b/i);
    const ram = ramMatch ? `${ramMatch[1]}GB` : '16GB';

    const storageMatch =
      full.match(/([0-9]{3})\s*gb\s*(?:ssd|storage)?/i) ||
      full.match(/([1-2])\s*tb/i);
    const storage = storageMatch ? storageMatch[0].toUpperCase() : '512GB SSD';

    const batteryMatch = full.match(/([0-9]{2,3})\s*%/);
    const batteryHealth = batteryMatch ? `${batteryMatch[1]}%` : '88%';

    const conditionGrade = /brand\s*new/i.test(full)
      ? 'Brand New'
      : /grade\s*a|clean|mint|uk\s*used/i.test(full)
      ? 'Grade A UK Used'
      : 'Grade B';

    return {
      brand,
      model,
      price: price || 0,
      conditionGrade,
      ram,
      storage,
      batteryHealth,
      cpu: full.includes('M1')
        ? 'Apple M1'
        : full.includes('i7')
        ? 'Intel Core i7'
        : 'Intel Core i5',
      screen: 'Retina / FHD Display',
      warranty: '30-day campus operational warranty',
      confidenceScore: price > 0 ? 0.8 : 0.55,
      flagReasons: ['Automated heuristic extraction from vendor chat'],
    };
  }

  /**
   * Ingests a raw inbound message, audio note, or photo from a seller.
   * Resets/extends the 30s silence timer in PostgreSQL so multi-message offers batch cleanly.
   */
  async handleInboundMessage(params: {
    sellerPhone: string;
    channel: ChannelType | 'TELEGRAM' | 'WHATSAPP';
    telegramHandle?: string;
    text?: string;
    audioUrl?: string;
    photoUrl?: string;
    requestId?: string;
  }) {
    let seller = await prisma.seller.findFirst({
      where: {
        OR: [
          { whatsappNumber: params.sellerPhone },
          ...(params.telegramHandle
            ? [
                { telegramHandle: params.telegramHandle },
                { telegramHandle: `@${params.telegramHandle.replace('@', '')}` },
              ]
            : []),
        ],
      },
    });

    if (!seller) {
      // Never auto-verify unknown senders; mark PENDING for admin review
      seller = await prisma.seller.create({
        data: {
          businessName: `Campus Vendor (${params.sellerPhone.slice(-4)})`,
          contactName: 'Vendor',
          whatsappNumber: params.sellerPhone,
          telegramHandle: params.telegramHandle,
          categories: ['LAPTOPS', 'PHONES'],
          verificationStatus: 'PENDING',
        },
      });
    } else if (!seller.telegramHandle && params.telegramHandle) {
      seller = await prisma.seller.update({
        where: { id: seller.id },
        data: { telegramHandle: params.telegramHandle },
      });
    }

    const newSilenceExpires = new Date(Date.now() + DEBOUNCE_WINDOW_MS);

    let batch = await prisma.inboundBatch.findFirst({
      where: {
        sellerId: seller.id,
        status: BatchStatus.COLLECTING,
        createdAt: { gte: new Date(Date.now() - 15 * 60 * 1000) },
      },
      orderBy: { createdAt: 'desc' },
    });

    if (batch) {
      batch = await prisma.inboundBatch.update({
        where: { id: batch.id },
        data: {
          rawMessages: params.text
            ? [...batch.rawMessages, params.text]
            : batch.rawMessages,
          rawPhotoUrls: params.photoUrl
            ? [...batch.rawPhotoUrls, params.photoUrl]
            : batch.rawPhotoUrls,
          rawAudioUrls: params.audioUrl
            ? [...batch.rawAudioUrls, params.audioUrl]
            : batch.rawAudioUrls,
          silenceExpires: newSilenceExpires,
          updatedAt: new Date(),
        },
      });
    } else {
      batch = await prisma.inboundBatch.create({
        data: {
          sellerId: seller.id,
          channel: params.channel as ChannelType,
          rawMessages: params.text ? [params.text] : [],
          rawAudioUrls: params.audioUrl ? [params.audioUrl] : [],
          rawPhotoUrls: params.photoUrl ? [params.photoUrl] : [],
          status: BatchStatus.COLLECTING,
          silenceExpires: newSilenceExpires,
        },
      });
    }

    let targetRequestId = params.requestId;
    if (!targetRequestId) {
      const recentBroadcast = await prisma.requestBroadcast.findFirst({
        where: { sellerId: seller.id },
        orderBy: { createdAt: 'desc' },
      });
      if (recentBroadcast) {
        targetRequestId = recentBroadcast.requestId;
      }
    }

    return {
      success: true,
      batchId: batch.id,
      silenceExpires: batch.silenceExpires,
      sellerId: seller.id,
      targetRequestId,
      messageCount: batch.rawMessages.length,
      photoCount: batch.rawPhotoUrls.length,
    };
  }

  /**
   * Process a batch whose silence window has elapsed (or triggered directly)
   */
  async processBatch(batchId: string, forcedRequestId?: string) {
    const batch = await prisma.inboundBatch.findUnique({
      where: { id: batchId },
      include: { seller: true },
    });

    if (!batch || batch.status === BatchStatus.COMPLETED) {
      return { success: false, reason: 'Batch already processed or not found' };
    }

    // Resolve the real target request from PostgreSQL (never a demo fallback)
    let targetRequest = null;
    if (forcedRequestId) {
      targetRequest = await prisma.buyerRequest.findUnique({
        where: { id: forcedRequestId },
      });
    }

    if (!targetRequest) {
      // Check if seller mentioned a request token like #REQ-XXXX in their messages
      const combinedText = batch.rawMessages.join(' ');
      const tokenMatch = combinedText.match(/#?(REQ-[A-Z0-9]{4,12})/i);
      if (tokenMatch) {
        targetRequest = await prisma.buyerRequest.findUnique({
          where: { publicToken: tokenMatch[1].toUpperCase() },
        });
      }
    }

    if (!targetRequest) {
      const recentBroadcast = await prisma.requestBroadcast.findFirst({
        where: { sellerId: batch.sellerId },
        orderBy: { createdAt: 'desc' },
        include: { request: true },
      });
      if (
        recentBroadcast?.request &&
        recentBroadcast.request.status !== 'EXPIRED' &&
        recentBroadcast.request.status !== 'CLOSED_LOST'
      ) {
        targetRequest = recentBroadcast.request;
      }
    }

    if (!targetRequest) {
      targetRequest = await prisma.buyerRequest.findFirst({
        where: {
          status: { in: ['OPEN', 'BROADCASTED', 'OFFERS_READY'] },
          expiresAt: { gt: new Date() },
        },
        orderBy: { createdAt: 'desc' },
      });
    }

    if (!targetRequest) {
      await prisma.inboundBatch.update({
        where: { id: batch.id },
        data: { status: BatchStatus.FAILED },
      });

      const botToken = process.env.TELEGRAM_BOT_TOKEN;
      if (batch.seller?.telegramHandle && botToken && botToken !== 'local-telegram-token') {
        fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            chat_id: batch.seller.telegramHandle,
            text: 'No active student request was found to attach your offer to. Please include the request code (e.g. #REQ-XXXX) when replying.',
          }),
        }).catch(() => {});
      }

      throw new Error('Cannot process batch: No active buyer request found');
    }

    // Step 1: Transcribe audio if any
    let audioTranscript: string | null = null;
    if (batch.rawAudioUrls.length > 0) {
      await prisma.inboundBatch.update({
        where: { id: batch.id },
        data: { status: BatchStatus.AUDIO_TRANSCRIBING },
      });
      audioTranscript = await aiService.transcribeAudio(batch.rawAudioUrls[0]);
    }

    // Step 2: Vision analysis if photos present
    let visionNotes = '';
    if (batch.rawPhotoUrls.length > 0) {
      await prisma.inboundBatch.update({
        where: { id: batch.id },
        data: { status: BatchStatus.VISION_PROCESSING },
      });
      const visionResult = await aiService.analyzePhotos(batch.rawPhotoUrls);
      visionNotes = `${visionResult.cosmeticAssessment}. OCR: ${visionResult.ocrTexts.join(', ')}`;
    }

    // Step 3: Extract structured JSON via AI or heuristic fallback
    await prisma.inboundBatch.update({
      where: { id: batch.id },
      data: { status: BatchStatus.JSON_STRUCTURING },
    });

    let structured: any = null;
    try {
      structured = await aiService.extractOfferSpecs({
        rawTexts: batch.rawMessages,
        audioTranscript,
        visionNotes,
      });
    } catch (e) {
      console.warn('[Debouncer] AI extraction failed, falling back to heuristics:', e);
    }

    if (!structured || !structured.price || structured.price <= 0) {
      structured = this.parseTextHeuristics(batch.rawMessages);
    }

    const offerId = crypto.randomUUID();
    const requestToken = targetRequest.publicToken;

    const rawPhotos =
      batch.rawPhotoUrls.length > 0
        ? batch.rawPhotoUrls
        : [
            'https://images.unsplash.com/photo-1517336714731-489689fd1ca8?auto=format&fit=crop&w=1000&q=80',
          ];

    const photos = await Promise.all(
      rawPhotos.map(async (p, idx) => {
        if (batch.rawPhotoUrls.length > 0) {
          const uploaded = await mediaService.uploadToFolder(
            p,
            `handular/requests/${requestToken}/offers/${offerId}`,
            `photo-${idx + 1}`
          );
          return uploaded.url;
        }
        return mediaService.formatAvifUrl(p);
      })
    );

    const nonCriticalKeywords = ['screen', 'warranty', 'display', 'charger'];
    const criticalFlags = (structured.flagReasons || []).filter(
      (reason: string) =>
        !nonCriticalKeywords.some((kw) => reason.toLowerCase().includes(kw))
    );
    const isHighConfidence =
      (structured.confidenceScore || 0) >= 0.85 &&
      criticalFlags.length === 0 &&
      Number(structured.price) > 0;
    const reviewStatus = isHighConfidence
      ? ReviewStatus.AUTO_APPROVED
      : ReviewStatus.PENDING_REVIEW;

    const offer = await prisma.offer.create({
      data: {
        id: offerId,
        requestId: targetRequest.id,
        sellerId: batch.sellerId,
        inboundBatchId: batch.id,
        brand: structured.brand || 'Device',
        model: structured.model || 'Model',
        specs: {
          cpu: structured.cpu,
          ram: structured.ram,
          storage: structured.storage,
          batteryHealth: structured.batteryHealth,
          screen: structured.screen,
          warranty: structured.warranty,
        },
        price: Number(structured.price) || 0,
        conditionGrade: structured.conditionGrade || 'Grade A UK Used',
        cloudinaryPhotos: photos,
        aiConfidenceScore: structured.confidenceScore || 0.75,
        reviewStatus,
        isPublishedToBuyer: isHighConfidence,
      },
    });

    if (!isHighConfidence) {
      await prisma.reviewTask.create({
        data: {
          offerId: offer.id,
          flagReason:
            (structured.flagReasons || []).join('; ') ||
            'Staff verification required',
        },
      });
    } else {
      await prisma.buyerRequest.update({
        where: { id: targetRequest.id },
        data: { status: 'OFFERS_READY' },
      });
    }

    await prisma.inboundBatch.update({
      where: { id: batch.id },
      data: {
        status: BatchStatus.COMPLETED,
        audioTranscript,
        extractedJson: structured as any,
      },
    });

    // Notify seller via Telegram
    const botToken = process.env.TELEGRAM_BOT_TOKEN;
    if (batch.seller?.telegramHandle && botToken && botToken !== 'local-telegram-token') {
      const notifyText = isHighConfidence
        ? `🎉 *Offer Approved & Published for #${requestToken}!*\n\n` +
          `📦 *Item:* ${offer.brand} ${offer.model}\n` +
          `💰 *Price:* ₦${Number(offer.price).toLocaleString()}\n` +
          `🏷️ *Grade:* ${offer.conditionGrade}\n\n` +
          `The student can now view and select your offer.`
        : `📋 *Offer Queued for Staff Review (#${requestToken})*\n\n` +
          `📦 *Item:* ${offer.brand} ${offer.model}\n` +
          `💰 *Price:* ₦${Number(offer.price).toLocaleString()}\n\n` +
          `Campus desk staff is verifying specs and will publish it shortly!`;

      fetch(`https://api.telegram.org/bot${botToken}/sendMessage`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          chat_id: batch.seller.telegramHandle,
          text: notifyText,
          parse_mode: 'Markdown',
        }),
      }).catch(() => {});
    }

    return {
      success: true,
      batchId: batch.id,
      offerId: offer.id,
      requestId: targetRequest.id,
      reviewStatus,
      structured,
    };
  }

  /**
   * Sweeps for batches whose silence window elapsed and processes them.
   */
  async sweepExpiredBatches() {
    const expiredBatches = await prisma.inboundBatch.findMany({
      where: {
        status: BatchStatus.COLLECTING,
        silenceExpires: { lte: new Date() },
      },
      take: 10,
    });

    const results = [];
    for (const b of expiredBatches) {
      try {
        const res = await this.processBatch(b.id);
        results.push(res);
      } catch (err: any) {
        console.error(`Failed to process batch ${b.id}:`, err);
        await prisma.inboundBatch
          .update({
            where: { id: b.id },
            data: { status: BatchStatus.FAILED },
          })
          .catch(() => {});
      }
    }

    return results;
  }
}

export const debouncerService = new DebouncerService();
