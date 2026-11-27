import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import bcrypt from 'bcryptjs';
import { z } from 'zod';
import prisma from '../../db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';

const createUserSchema = z.object({
  email: z.string().email(),
  password: z.string().min(6),
  name: z.string().min(1),
  role: z.enum(['ADMIN', 'LOAN_OFFICER', 'AUDITOR', 'STANDARD_USER']).default('STANDARD_USER'),
});

export const userRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // All user management routes require ADMIN role
  server.get('/', { preHandler: [requireRoles('ADMIN')] }, async (request, reply) => {
    const orgId = request.user!.organizationId;

    const users = await prisma.user.findMany({
      where: { organizationId: orgId },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    return reply.send({ data: users });
  });

  server.post('/', { preHandler: [requireRoles('ADMIN')] }, async (request, reply) => {
    const orgId = request.user!.organizationId;
    const parseResult = createUserSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parseResult.error.issues,
      });
    }

    const { email, password, name, role } = parseResult.data;

    const existing = await prisma.user.findUnique({ where: { email } });
    if (existing) {
      return reply.status(409).send({
        error: 'Conflict',
        message: 'A user with this email address already exists.',
      });
    }

    const passwordHash = await bcrypt.hash(password, 10);
    const user = await prisma.user.create({
      data: {
        organizationId: orgId,
        email,
        passwordHash,
        name,
        role,
      },
      select: {
        id: true,
        email: true,
        name: true,
        role: true,
        createdAt: true,
      },
    });

    return reply.status(201).send({
      message: 'User created successfully',
      user,
    });
  });

  server.patch('/:id/role', { preHandler: [requireRoles('ADMIN')] }, async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { id } = request.params as { id: string };
    const { role } = request.body as { role: string };

    const validRoles = ['ADMIN', 'LOAN_OFFICER', 'AUDITOR', 'STANDARD_USER'];
    if (!validRoles.includes(role)) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: `Invalid role. Allowed roles: ${validRoles.join(', ')}`,
      });
    }

    const targetUser = await prisma.user.findFirst({
      where: { id, organizationId: orgId },
    });

    if (!targetUser) {
      return reply.status(404).send({ error: 'User not found' });
    }

    const updated = await prisma.user.update({
      where: { id },
      data: { role },
      select: { id: true, email: true, name: true, role: true },
    });

    return reply.send({
      message: 'User role updated',
      user: updated,
    });
  });
};
