import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';
import { prisma } from '../modules/common/prisma';

export interface AuthenticatedUser {
  id: string;
  email?: string;
  role: 'ADMIN' | 'STAFF' | 'STUDENT';
}

declare module 'fastify' {
  interface FastifyInstance {
    authenticateStaff: (request: FastifyRequest, reply: FastifyReply) => Promise<void>;
  }
}

declare module '@fastify/jwt' {
  interface FastifyJWT {
    payload: {
      sub?: string;
      id?: string;
      email?: string;
      role?: 'ADMIN' | 'STAFF' | 'STUDENT' | 'STUDENT_REFRESH';
    };
    user: AuthenticatedUser;
  }
}

// 60s cache for active staff profiles so removed staff lose access quickly
const staffCache = new Map<string, { role: 'ADMIN' | 'STAFF'; email: string; expiresAt: number }>();

export function invalidateStaffCache(staffId?: string) {
  if (staffId) {
    staffCache.delete(staffId);
  } else {
    staffCache.clear();
  }
}

export async function authenticateStaff(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Missing or invalid Authorization header' });
  }

  try {
    const decoded = await request.jwtVerify<{
      sub?: string;
      id?: string;
      email?: string;
      role?: 'ADMIN' | 'STAFF' | 'STUDENT';
    }>();

    const staffId = decoded.sub || decoded.id;
    if (!staffId || (decoded.role !== 'ADMIN' && decoded.role !== 'STAFF')) {
      return reply.status(403).send({ error: 'Forbidden: Staff access required' });
    }

    const now = Date.now();
    const cached = staffCache.get(staffId);
    if (cached && cached.expiresAt > now) {
      request.user = { id: staffId, email: cached.email, role: cached.role };
      return;
    }

    // Verify staff still exists in PostgreSQL
    const staff = await prisma.staffProfile.findUnique({
      where: { id: staffId },
      select: { id: true, email: true, role: true },
    });

    if (!staff) {
      staffCache.delete(staffId);
      return reply.status(401).send({ error: 'Staff account no longer active' });
    }

    staffCache.set(staffId, {
      role: staff.role,
      email: staff.email,
      expiresAt: now + 60 * 1000,
    });

    request.user = {
      id: staff.id,
      email: staff.email,
      role: staff.role,
    };
  } catch {
    return reply.status(401).send({ error: 'Unauthorized: Invalid or expired token' });
  }
}

export async function authenticateStudent(
  request: FastifyRequest,
  reply: FastifyReply
) {
  const authHeader = request.headers.authorization;
  if (!authHeader || !authHeader.startsWith('Bearer ')) {
    return reply.status(401).send({ error: 'Please sign in to continue' });
  }

  try {
    const decoded = await request.jwtVerify<{
      sub?: string;
      id?: string;
      email?: string;
      role?: string;
    }>();

    const studentId = decoded.sub || decoded.id;
    if (!studentId || decoded.role !== 'STUDENT') {
      return reply.status(403).send({ error: 'Student authentication required' });
    }

    request.user = {
      id: studentId,
      email: decoded.email,
      role: 'STUDENT',
    };
  } catch {
    return reply.status(401).send({ error: 'Session expired. Please sign in again.' });
  }
}

export async function authPlugin(fastify: FastifyInstance) {
  fastify.decorate('authenticateStaff', authenticateStaff);
}
