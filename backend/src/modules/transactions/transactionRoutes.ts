import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';

export const transactionRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // GET /api/transactions - Complete financial ledger history
  server.get('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { loanId, type, limit = 50, offset = 0 } = request.query as {
      loanId?: string;
      type?: string;
      limit?: number;
      offset?: number;
    };

    const where: any = { organizationId: orgId };
    if (loanId) where.loanId = loanId;
    if (type) where.type = type;

    const [transactions, totalCount] = await Promise.all([
      prisma.transaction.findMany({
        where,
        orderBy: { createdAt: 'desc' },
        take: Number(limit),
        skip: Number(offset),
        include: {
          loan: {
            select: {
              id: true,
              loanNumber: true,
              customer: {
                select: {
                  firstName: true,
                  lastName: true,
                  customerNumber: true,
                },
              },
            },
          },
        },
      }),
      prisma.transaction.count({ where }),
    ]);

    return reply.send({
      data: transactions,
      totalCount,
      limit: Number(limit),
      offset: Number(offset),
    });
  });

  // GET /api/transactions/:id
  server.get('/:id', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { id } = request.params as { id: string };

    const transaction = await prisma.transaction.findFirst({
      where: { id, organizationId: orgId },
      include: {
        loan: {
          include: {
            customer: true,
          },
        },
      },
    });

    if (!transaction) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Transaction '${id}' not found.`,
      });
    }

    return reply.send({ transaction });
  });
};
