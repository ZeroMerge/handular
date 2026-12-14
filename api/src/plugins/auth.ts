import { FastifyInstance, FastifyRequest, FastifyReply } from 'fastify';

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

export async function authPlugin(fastify: FastifyInstance) {
  fastify.decorate(
    'authenticateStaff',
    async (request: FastifyRequest, reply: FastifyReply) => {
      const authHeader = request.headers.authorization;
      const isDev = process.env.NODE_ENV !== 'production';

      // Local development convenience bypass when no Authorization header is sent
      if (isDev && !authHeader) {
        request.user = {
          id: 'dev-staff-id',
          email: 'admin@handular.com',
          role: 'ADMIN',
        };
        return;
      }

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

        if (decoded.role !== 'ADMIN' && decoded.role !== 'STAFF') {
          return reply.status(403).send({ error: 'Forbidden: Staff access required' });
        }

        request.user = {
          id: decoded.sub || decoded.id || 'staff',
          email: decoded.email,
          role: decoded.role,
        };
      } catch {
        return reply.status(401).send({ error: 'Unauthorized: Invalid or expired token' });
      }
    }
  );
}
