import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';

const loginSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
});

export const authRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  // POST /api/auth/login
  server.post('/login', async (request, reply) => {
    const parseResult = loginSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'Invalid email or password format.',
        details: parseResult.error.issues,
      });
    }

    const { email, password } = parseResult.data;

    const user = await prisma.user.findUnique({
      where: { email },
      include: { organization: true },
    });

    if (!user) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid credentials.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const passwordMatches = await bcrypt.compare(password, user.passwordHash);
    if (!passwordMatches) {
      return reply.status(401).send({
        error: 'Unauthorized',
        message: 'Invalid credentials.',
        code: 'INVALID_CREDENTIALS',
      });
    }

    const payload = {
      userId: user.id,
      organizationId: user.organizationId,
      role: user.role,
      email: user.email,
      name: user.name,
    };

    const token = server.jwt.sign(payload, { expiresIn: '8h' });

    // Record audit log
    await prisma.auditLog.create({
      data: {
        organizationId: user.organizationId,
        userId: user.id,
        action: 'USER_LOGIN',
        entityType: 'USER',
        entityId: user.id,
        details: JSON.stringify({ email: user.email, timestamp: new Date().toISOString() }),
      },
    });

    return reply.status(200).send({
      message: 'Login successful',
      token,
      user: {
        id: user.id,
        name: user.name,
        email: user.email,
        role: user.role,
        organization: {
          id: user.organization.id,
          name: user.organization.name,
          code: user.organization.code,
        },
      },
    });
  });

  // POST /api/auth/logout
  server.post('/logout', { preHandler: [authenticate] }, async (request, reply) => {
    if (request.user) {
      await prisma.auditLog.create({
        data: {
          organizationId: request.user.organizationId,
          userId: request.user.userId,
          action: 'USER_LOGOUT',
          entityType: 'USER',
          entityId: request.user.userId,
          details: JSON.stringify({ timestamp: new Date().toISOString() }),
        },
      });
    }

    return reply.status(200).send({
      message: 'Logged out successfully',
    });
  });

  // GET /api/auth/me
  server.get('/me', { preHandler: [authenticate] }, async (request, reply) => {
    const user = await prisma.user.findUnique({
      where: { id: request.user!.userId },
      include: { organization: true },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
        organization: {
          select: {
            id: true,
            name: true,
            code: true,
          },
        },
      },
    });

    if (!user) {
      return reply.status(404).send({ error: 'User not found' });
    }

    return reply.send({ user });
  });
};
