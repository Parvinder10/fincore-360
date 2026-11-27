import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';

const customerCreateSchema = z.object({
  firstName: z.string().min(1, 'First name is required'),
  lastName: z.string().min(1, 'Last name is required'),
  email: z.string().email('Invalid email address'),
  phone: z.string().min(7, 'Valid phone number required'),
  creditScore: z.number().int().min(300).max(850, 'Credit score must be between 300 and 850'),
  employmentStatus: z.enum(['EMPLOYED', 'SELF_EMPLOYED', 'BUSINESS', 'UNEMPLOYED']),
  annualIncome: z.number().positive('Annual income must be positive'),
  kycStatus: z.enum(['PENDING', 'VERIFIED', 'REJECTED']).default('PENDING'),
});

const customerUpdateSchema = customerCreateSchema.partial();

export const customerRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // GET /api/customers
  server.get('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { search, kycStatus } = request.query as { search?: string; kycStatus?: string };

    const where: any = { organizationId: orgId };

    if (kycStatus) {
      where.kycStatus = kycStatus;
    }

    if (search) {
      where.OR = [
        { firstName: { contains: search } },
        { lastName: { contains: search } },
        { email: { contains: search } },
        { customerNumber: { contains: search } },
      ];
    }

    const customers = await prisma.customer.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        _count: {
          select: { loans: true },
        },
      },
    });

    return reply.send({ data: customers, count: customers.length });
  });

  // GET /api/customers/:id
  server.get('/:id', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { id } = request.params as { id: string };

    const customer = await prisma.customer.findFirst({
      where: { id, organizationId: orgId },
      include: {
        loans: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!customer) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Customer with ID '${id}' not found in your organization.`,
        code: 'CUSTOMER_NOT_FOUND',
      });
    }

    return reply.send({ customer });
  });

  // POST /api/customers
  server.post('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const parseResult = customerCreateSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid customer payload.',
        details: parseResult.error.issues,
      });
    }

    const count = await prisma.customer.count({ where: { organizationId: orgId } });
    const customerNumber = `CUST-${10001 + count}`;

    const newCustomer = await prisma.customer.create({
      data: {
        ...parseResult.data,
        organizationId: orgId,
        customerNumber,
      },
    });

    await prisma.auditLog.create({
      data: {
        organizationId: orgId,
        userId: request.user!.userId,
        action: 'CUSTOMER_CREATED',
        entityType: 'CUSTOMER',
        entityId: newCustomer.id,
        details: JSON.stringify({ customerNumber, name: `${newCustomer.firstName} ${newCustomer.lastName}` }),
      },
    });

    return reply.status(201).send({
      message: 'Customer registered successfully',
      customer: newCustomer,
    });
  });

  // PUT /api/customers/:id
  server.put('/:id', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { id } = request.params as { id: string };

    const existing = await prisma.customer.findFirst({
      where: { id, organizationId: orgId },
    });

    if (!existing) {
      return reply.status(404).send({
        error: 'Not Found',
        message: 'Customer not found.',
      });
    }

    const parseResult = customerUpdateSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        details: parseResult.error.issues,
      });
    }

    const updated = await prisma.customer.update({
      where: { id },
      data: parseResult.data,
    });

    return reply.send({
      message: 'Customer updated successfully',
      customer: updated,
    });
  });
};
