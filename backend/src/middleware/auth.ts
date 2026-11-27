import { FastifyRequest, FastifyReply } from 'fastify';

export interface AuthUserPayload {
  userId: string;
  organizationId: string;
  role: 'ADMIN' | 'LOAN_OFFICER' | 'AUDITOR' | 'STANDARD_USER';
  email: string;
  name: string;
}

declare module 'fastify' {
  interface FastifyRequest {
    user?: AuthUserPayload;
  }
}

export async function authenticate(request: FastifyRequest, reply: FastifyReply) {
  try {
    const authHeader = request.headers.authorization;
    if (!authHeader || !authHeader.startsWith('Bearer ')) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Missing or malformed Authorization header. Expected Bearer <token>.',
        code: 'AUTH_REQUIRED',
      });
    }

    const token = authHeader.substring(7);
    const decoded = request.server.jwt.verify<AuthUserPayload>(token);

    if (!decoded || !decoded.userId || !decoded.organizationId) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid or expired token payload.',
        code: 'TOKEN_INVALID',
      });
    }

    request.user = decoded;
  } catch (error: any) {
    return reply.status(401).send({
      error: 'Unauthorized',
      message: error.message || 'Token verification failed.',
      code: 'TOKEN_EXPIRED_OR_INVALID',
    });
  }
}

export function requireRoles(...allowedRoles: string[]) {
  return async (request: FastifyRequest, reply: FastifyReply) => {
    if (!request.user) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'User authentication required.',
      });
    }

    if (!allowedRoles.includes(request.user.role)) {
      return reply.status(403).send({
        error: 'Forbidden',
        message: `Insufficient permissions. Required roles: [${allowedRoles.join(', ')}], current role: ${request.user.role}`,
        code: 'INSUFFICIENT_PERMISSIONS',
      });
    }
  };
}
