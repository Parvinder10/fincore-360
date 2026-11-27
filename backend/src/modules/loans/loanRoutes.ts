import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import prisma from '../../db.js';
import { authenticate, requireRoles } from '../../middleware/auth.js';
import { FinancialCalculationEngine, roundCurrency } from '../../calculations/financialEngine.js';

const loanCalculationSchema = z.object({
  principalAmount: z.number().positive('Principal amount must be positive'),
  annualInterestRate: z.number().min(0, 'Interest rate cannot be negative').max(100, 'Interest rate must be <= 100%'),
  termMonths: z.number().int().min(1, 'Term must be at least 1 month').max(360, 'Term must be at most 360 months'),
  calculationMethod: z.enum(['REDUCING_BALANCE', 'FLAT_RATE']).default('REDUCING_BALANCE'),
  disbursementDate: z.string().optional(),
  firstPaymentDate: z.string().optional(),
});

const loanCreateSchema = loanCalculationSchema.extend({
  customerId: z.string().min(1, 'Customer ID is required'),
});

export const loanRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // POST /api/loans/calculate - Pre-flight calculation oracle endpoint
  server.post('/calculate', async (request, reply) => {
    const parseResult = loanCalculationSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid loan calculation parameters.',
        details: parseResult.error.issues,
      });
    }

    const {
      principalAmount,
      annualInterestRate,
      termMonths,
      calculationMethod,
      disbursementDate,
      firstPaymentDate,
    } = parseResult.data;

    // Check optional defect header for demonstration
    const defectFlag = request.headers['x-defect-scenario'] as string | undefined;

    try {
      const calculation = FinancialCalculationEngine.generateSchedule(
        {
          principalAmount,
          annualInterestRate,
          termMonths,
          calculationMethod,
          disbursementDate: disbursementDate ? new Date(disbursementDate) : new Date(),
          firstPaymentDate: firstPaymentDate ? new Date(firstPaymentDate) : undefined,
        },
        defectFlag
      );

      return reply.send({
        principalAmount,
        annualInterestRate,
        termMonths,
        calculationMethod,
        monthlyEMI: calculation.monthlyEMI,
        totalInterest: calculation.totalInterest,
        totalPayable: calculation.totalPayable,
        schedulePreview: calculation.schedule,
      });
    } catch (err: any) {
      return reply.status(400).send({
        error: 'Calculation Error',
        message: err.message,
      });
    }
  });

  // GET /api/loans - List loans for current org
  server.get('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { status, customerId } = request.query as { status?: string; customerId?: string };

    const where: any = { organizationId: orgId };
    if (status) where.status = status;
    if (customerId) where.customerId = customerId;

    const loans = await prisma.loan.findMany({
      where,
      orderBy: { createdAt: 'desc' },
      include: {
        customer: {
          select: {
            id: true,
            customerNumber: true,
            firstName: true,
            lastName: true,
            email: true,
            creditScore: true,
          },
        },
        _count: {
          select: {
            repaymentSchedules: true,
            transactions: true,
          },
        },
      },
    });

    return reply.send({ data: loans, count: loans.length });
  });

  // GET /api/loans/:id - Get complete loan details with amortization schedule and transactions
  server.get('/:id', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { id } = request.params as { id: string };

    const loan = await prisma.loan.findFirst({
      where: { id, organizationId: orgId },
      include: {
        customer: true,
        repaymentSchedules: {
          orderBy: { installmentNumber: 'asc' },
        },
        transactions: {
          orderBy: { createdAt: 'desc' },
        },
      },
    });

    if (!loan) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Loan with ID '${id}' not found.`,
        code: 'LOAN_NOT_FOUND',
      });
    }

    return reply.send({ loan });
  });

  // POST /api/loans - Create new loan origination
  server.post('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const parseResult = loanCreateSchema.safeParse(request.body);

    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid loan payload.',
        details: parseResult.error.issues,
      });
    }

    const {
      customerId,
      principalAmount,
      annualInterestRate,
      termMonths,
      calculationMethod,
      disbursementDate,
      firstPaymentDate,
    } = parseResult.data;

    // Verify customer exists and belongs to the same org
    const customer = await prisma.customer.findFirst({
      where: { id: customerId, organizationId: orgId },
    });

    if (!customer) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Customer '${customerId}' does not exist in your organization.`,
        code: 'CUSTOMER_NOT_FOUND',
      });
    }

    // Check optional defect header
    const defectFlag = request.headers['x-defect-scenario'] as string | undefined;

    // Run financial calculation
    const calc = FinancialCalculationEngine.generateSchedule(
      {
        principalAmount,
        annualInterestRate,
        termMonths,
        calculationMethod,
        disbursementDate: disbursementDate ? new Date(disbursementDate) : new Date(),
        firstPaymentDate: firstPaymentDate ? new Date(firstPaymentDate) : undefined,
      },
      defectFlag
    );

    const loanCount = await prisma.loan.count({ where: { organizationId: orgId } });
    const loanNumber = `LN-2026-${String(loanCount + 1).padStart(4, '0')}`;

    const disbDate = disbursementDate ? new Date(disbursementDate) : new Date();
    const firstPayDate = firstPaymentDate
      ? new Date(firstPaymentDate)
      : new Date(calc.schedule[0].dueDate);

    // Create loan and associated repayment schedule inside a transaction
    const newLoan = await prisma.$transaction(async (tx) => {
      const createdLoan = await tx.loan.create({
        data: {
          organizationId: orgId,
          customerId,
          loanNumber,
          principalAmount,
          annualInterestRate,
          termMonths,
          calculationMethod,
          monthlyEMI: calc.monthlyEMI,
          totalInterest: calc.totalInterest,
          totalPayable: calc.totalPayable,
          disbursementDate: disbDate,
          firstPaymentDate: firstPayDate,
          status: 'PENDING_APPROVAL',
          outstandingPrincipal: principalAmount,
          outstandingInterest: calc.totalInterest,
          totalPaidPrincipal: 0,
          totalPaidInterest: 0,
          totalLateFees: 0,
        },
      });

      // Insert all amortization schedule installments
      for (const item of calc.schedule) {
        await tx.repaymentSchedule.create({
          data: {
            loanId: createdLoan.id,
            installmentNumber: item.installmentNumber,
            dueDate: new Date(item.dueDate),
            beginningBalance: item.beginningBalance,
            emi: item.emi,
            principalAmount: item.principalAmount,
            interestAmount: item.interestAmount,
            endingBalance: item.endingBalance,
            status: 'PENDING',
          },
        });
      }

      await tx.auditLog.create({
        data: {
          organizationId: orgId,
          userId: request.user!.userId,
          action: 'LOAN_ORIGINATION_CREATED',
          entityType: 'LOAN',
          entityId: createdLoan.id,
          details: JSON.stringify({
            loanNumber,
            principalAmount,
            termMonths,
            monthlyEMI: calc.monthlyEMI,
          }),
        },
      });

      return createdLoan;
    });

    const fullLoan = await prisma.loan.findUnique({
      where: { id: newLoan.id },
      include: {
        customer: true,
        repaymentSchedules: { orderBy: { installmentNumber: 'asc' } },
      },
    });

    return reply.status(201).send({
      message: 'Loan created successfully in PENDING_APPROVAL status',
      loan: fullLoan,
    });
  });

  // POST /api/loans/:id/approve - Approve & Disburse Loan
  server.post(
    '/:id/approve',
    { preHandler: [requireRoles('ADMIN', 'LOAN_OFFICER')] },
    async (request, reply) => {
      const orgId = request.user!.organizationId;
      const { id } = request.params as { id: string };

      const loan = await prisma.loan.findFirst({
        where: { id, organizationId: orgId },
      });

      if (!loan) {
        return reply.status(404).send({ error: 'Loan not found' });
      }

      if (loan.status !== 'PENDING_APPROVAL' && loan.status !== 'DRAFT') {
        return reply.status(400).send({
          error: 'Invalid State Transition',
          message: `Cannot approve loan in '${loan.status}' status. Only PENDING_APPROVAL or DRAFT can be approved.`,
          code: 'INVALID_STATUS_TRANSITION',
        });
      }

      const txnCount = await prisma.transaction.count({ where: { organizationId: orgId } });
      const transactionNumber = `TXN-2026-${String(txnCount + 1).padStart(4, '0')}`;

      // Update loan status to ACTIVE and record DISBURSEMENT transaction in ledger
      const updatedLoan = await prisma.$transaction(async (tx) => {
        const approved = await tx.loan.update({
          where: { id: loan.id },
          data: {
            status: 'ACTIVE',
            disbursementDate: new Date(),
          },
        });

        await tx.transaction.create({
          data: {
            organizationId: orgId,
            loanId: loan.id,
            transactionNumber,
            idempotencyKey: `IDEMP-DISB-${loan.id}`,
            type: 'DISBURSEMENT',
            amount: loan.principalAmount,
            principalPortion: loan.principalAmount,
            interestPortion: 0,
            feePortion: 0,
            balanceAfter: loan.principalAmount,
            paymentMethod: 'BANK_TRANSFER',
            referenceNote: `Loan disbursed by ${request.user!.name}`,
            processedBy: request.user!.userId,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: orgId,
            userId: request.user!.userId,
            action: 'LOAN_APPROVED_AND_DISBURSED',
            entityType: 'LOAN',
            entityId: loan.id,
            details: JSON.stringify({ amount: loan.principalAmount, transactionNumber }),
          },
        });

        return approved;
      });

      return reply.send({
        message: 'Loan successfully approved and disbursed',
        loan: updatedLoan,
      });
    }
  );

  // POST /api/loans/:id/reject - Reject Loan
  server.post(
    '/:id/reject',
    { preHandler: [requireRoles('ADMIN', 'LOAN_OFFICER')] },
    async (request, reply) => {
      const orgId = request.user!.organizationId;
      const { id } = request.params as { id: string };
      const { reason } = (request.body as { reason?: string }) || {};

      const loan = await prisma.loan.findFirst({
        where: { id, organizationId: orgId },
      });

      if (!loan) {
        return reply.status(404).send({ error: 'Loan not found' });
      }

      if (loan.status !== 'PENDING_APPROVAL' && loan.status !== 'DRAFT') {
        return reply.status(400).send({
          error: 'Invalid State Transition',
          message: `Cannot reject loan in '${loan.status}' status.`,
        });
      }

      const rejectedLoan = await prisma.loan.update({
        where: { id: loan.id },
        data: { status: 'REJECTED' },
      });

      await prisma.auditLog.create({
        data: {
          organizationId: orgId,
          userId: request.user!.userId,
          action: 'LOAN_REJECTED',
          entityType: 'LOAN',
          entityId: loan.id,
          details: JSON.stringify({ reason: reason || 'Not specified' }),
        },
      });

      return reply.send({
        message: 'Loan rejected',
        loan: rejectedLoan,
      });
    }
  );
};
