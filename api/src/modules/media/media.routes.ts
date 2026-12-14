import { FastifyInstance } from 'fastify';
import { z } from 'zod';
import { mediaService } from './media.service';
import { authenticateStaff } from '../../plugins/auth';

const UploadSchema = z.object({
  file: z.string().min(1),
  entityType: z.enum(['vendors', 'requests', 'students']).default('vendors'),
  entityId: z.string().min(1).default('general'),
  publicId: z.string().optional(),
});

export async function mediaRoutes(fastify: FastifyInstance) {
  // 1. Direct Browser Signed Upload Signature (avoids routing image binaries through API RAM)
  fastify.get('/api/v1/media/signature', async (request, reply) => {
    const {
      entityType = 'vendors',
      entityId = 'general',
      publicId,
    } = (request.query as {
      entityType?: string;
      entityId?: string;
      publicId?: string;
    }) || {};

    const safeType = ['vendors', 'requests', 'students'].includes(entityType)
      ? entityType
      : 'vendors';
    const safeId = entityId.replace(/[^a-zA-Z0-9_-]/g, '') || 'general';
    const safePublicId = publicId
      ? publicId.replace(/[^a-zA-Z0-9_-]/g, '')
      : undefined;
    const folder = `handular/${safeType}/${safeId}`;

    return reply.send(mediaService.getUploadSignature(folder, safePublicId));
  });

  // 2. Server-mediated upload fallback (used by Telegram ingestion & local dev fallback)
  fastify.post('/api/v1/media/upload', async (request, reply) => {
    const parsed = UploadSchema.safeParse(request.body);
    if (!parsed.success) {
      return reply.status(400).send({
        error: 'Invalid media upload payload',
        details: parsed.error.errors,
      });
    }

    const { file, entityType, entityId, publicId } = parsed.data;
    const safeId = entityId.replace(/[^a-zA-Z0-9_-]/g, '');
    const folder = `handular/${entityType}/${safeId}`;

    const result = await mediaService.uploadToFolder(file, folder, publicId);
    return reply.send({
      url: result.url,
      publicId: result.publicId,
      folder,
      storedInCloudinary: result.storedInCloudinary,
    });
  });

  // 3. Delete an entity's media folder (admin only)
  fastify.delete(
    '/api/v1/media/folder',
    { onRequest: [authenticateStaff] },
    async (request, reply) => {
      const { entityType, entityId } = (request.query as {
        entityType?: string;
        entityId?: string;
      }) || {};

      if (!entityType || !entityId) {
        return reply
          .status(400)
          .send({ error: 'entityType and entityId are required' });
      }

      const safeType = entityType.replace(/[^a-zA-Z0-9_-]/g, '');
      const safeId = entityId.replace(/[^a-zA-Z0-9_-]/g, '');
      const folder = `handular/${safeType}/${safeId}`;
      const result = await mediaService.deleteFolder(folder);
      return reply.send({ folder, ...result });
    }
  );
}
