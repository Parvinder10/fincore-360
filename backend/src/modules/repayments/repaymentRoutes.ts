import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import { z } from 'zod';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';
import { FinancialCalculationEngine, roundCurrency } from '../../calculations/financialEngine.js';

const repaymentSchema = z.object({
  loanId: z.string().min(1, 'Loan ID is required'),
  amount: z.number().positive('Repayment amount must be positive'),
  paymentMethod: z.enum(['BANK_TRANSFER', 'ACH', 'CARD', 'INTERNAL_TRANSFER']).default('BANK_TRANSFER'),
  idempotencyKey: z.string().optional(),
  referenceNote: z.string().optional(),
});

export const repaymentRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // POST /api/repayments - Process loan repayment (full, partial, early settlement)
  server.post('/', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const defectFlag = request.headers['x-defect-scenario'] as string | undefined;

    const parseResult = repaymentSchema.safeParse(request.body);
    if (!parseResult.success) {
      return reply.status(400).send({
        error: 'Validation Error',
        message: 'Invalid repayment payload.',
        details: parseResult.error.issues,
      });
    }

    const { loanId, amount, paymentMethod, idempotencyKey, referenceNote } = parseResult.data;

    // Idempotency check: prevent duplicate transactions
    if (idempotencyKey) {
      // Controlled Defect 3: Duplicate repayment processing (bypassing idempotency guard)
      const shouldBypassIdempotency = defectFlag === 'DEFECT_DUPLICATE_PAYMENT';

      if (!shouldBypassIdempotency) {
        const existingTx = await prisma.transaction.findFirst({
          where: {
            organizationId: orgId,
            idempotencyKey,
          },
        });

        if (existingTx) {
          return reply.status(409).send({
            error: 'Duplicate Transaction',
            message: `Transaction with idempotency key '${idempotencyKey}' has already been processed.`,
            code: 'DUPLICATE_IDEMPOTENCY_KEY',
            transaction: existingTx,
          });
        }
      }
    }

    // Retrieve loan with current status & schedule
    const loan = await prisma.loan.findFirst({
      where: { id: loanId, organizationId: orgId },
      include: {
        repaymentSchedules: {
          orderBy: { installmentNumber: 'asc' },
        },
      },
    });

    if (!loan) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Loan with ID '${loanId}' not found in your organization.`,
        code: 'LOAN_NOT_FOUND',
      });
    }

    if (loan.status !== 'ACTIVE') {
      return reply.status(400).send({
        error: 'Invalid Loan State',
        message: `Cannot process repayment for loan in '${loan.status}' status. Only ACTIVE loans accept repayments.`,
        code: 'LOAN_NOT_ACTIVE',
      });
    }

    const totalOutstanding = roundCurrency(loan.outstandingPrincipal + loan.outstandingInterest + loan.totalLateFees);
    if (amount > totalOutstanding + 5.0) { // allowance for minor penny differences
      return reply.status(400).send({
        error: 'Overpayment Exceeds Total Balance',
        message: `Payment amount (${amount}) exceeds total remaining balance (${totalOutstanding}).`,
        code: 'EXCESSIVE_OVERPAYMENT',
      });
    }

    // Execute waterfall allocation
    const allocation = FinancialCalculationEngine.allocateRepayment(
      amount,
      loan.outstandingPrincipal,
      loan.outstandingInterest,
      loan.totalLateFees,
      defectFlag
    );

    const txnCount = await prisma.transaction.count({ where: { organizationId: orgId } });
    const transactionNumber = `TXN-2026-${String(txnCount + 1).padStart(4, '0')}`;

    // Generate unique key if defect bypasses unique constraint
    const effectiveIdempotencyKey = defectFlag === 'DEFECT_DUPLICATE_PAYMENT'
      ? `${idempotencyKey}-dup-${Date.now()}`
      : idempotencyKey || `TXN-KEY-${Date.now()}-${Math.random()}`;

    // Execute atomic transaction with optimistic locking on version
    try {
      const result = await prisma.$transaction(async (tx) => {
        // Concurrency check: optimistic locking via version check
        const currentLoan = await tx.loan.findUnique({
          where: { id: loan.id },
          select: { version: true },
        });

        if (!currentLoan || currentLoan.version !== loan.version) {
          throw new Error('CONCURRENCY_CONFLICT: Loan was modified concurrently by another transaction.');
        }

        // Determine new loan status: if outstanding principal <= 0, mark CLOSED
        const isFullyPaid = allocation.newOutstandingPrincipal <= 0.01;
        const newStatus = isFullyPaid ? 'CLOSED' : 'ACTIVE';

        // Update Loan
        const updatedLoan = await tx.loan.update({
          where: { id: loan.id },
          data: {
            outstandingPrincipal: allocation.newOutstandingPrincipal,
            outstandingInterest: allocation.newOutstandingInterest,
            totalPaidPrincipal: roundCurrency(loan.totalPaidPrincipal + allocation.principalPortion),
            totalPaidInterest: roundCurrency(loan.totalPaidInterest + allocation.interestPortion),
            totalLateFees: roundCurrency(Math.max(0, loan.totalLateFees - allocation.feePortion)),
            status: newStatus,
            version: { increment: 1 },
          },
        });

        // Update Repayment Schedules waterfall
        let unallocatedRepayment = amount;
        for (const scheduleItem of loan.repaymentSchedules) {
          if (unallocatedRepayment <= 0) break;
          if (scheduleItem.status === 'PAID') continue;

          const remainingDue = roundCurrency(scheduleItem.emi - scheduleItem.paidAmount);
          if (remainingDue <= 0) continue;

          if (unallocatedRepayment >= remainingDue) {
            unallocatedRepayment = roundCurrency(unallocatedRepayment - remainingDue);
            await tx.repaymentSchedule.update({
              where: { id: scheduleItem.id },
              data: {
                paidAmount: scheduleItem.emi,
                status: 'PAID',
                paidDate: new Date(),
              },
            });
          } else {
            const newPaid = roundCurrency(scheduleItem.paidAmount + unallocatedRepayment);
            unallocatedRepayment = 0;
            await tx.repaymentSchedule.update({
              where: { id: scheduleItem.id },
              data: {
                paidAmount: newPaid,
                status: 'PARTIALLY_PAID',
                paidDate: new Date(),
              },
            });
          }
        }

        // Record in Double-Entry Ledger
        const ledgerTransaction = await tx.transaction.create({
          data: {
            organizationId: orgId,
            loanId: loan.id,
            transactionNumber,
            idempotencyKey: effectiveIdempotencyKey,
            type: allocation.principalPortion === loan.outstandingPrincipal ? 'REPAYMENT' : 'PARTIAL_REPAYMENT',
            amount,
            principalPortion: allocation.principalPortion,
            interestPortion: allocation.interestPortion,
            feePortion: allocation.feePortion,
            balanceAfter: allocation.newOutstandingPrincipal,
            paymentMethod,
            referenceNote: referenceNote || 'Loan repayment processed',
            processedBy: request.user!.userId,
          },
        });

        await tx.auditLog.create({
          data: {
            organizationId: orgId,
            userId: request.user!.userId,
            action: 'REPAYMENT_PROCESSED',
            entityType: 'TRANSACTION',
            entityId: ledgerTransaction.id,
            details: JSON.stringify({
              loanId: loan.id,
              amount,
              principalPortion: allocation.principalPortion,
              interestPortion: allocation.interestPortion,
              newBalance: allocation.newOutstandingPrincipal,
            }),
          },
        });

        return { updatedLoan, ledgerTransaction };
      });

      return reply.status(200).send({
        message: 'Repayment processed successfully',
        transaction: result.ledgerTransaction,
        loan: result.updatedLoan,
        allocation,
      });
    } catch (err: any) {
      if (err.message && err.message.includes('CONCURRENCY_CONFLICT')) {
        return reply.status(409).send({
          error: 'Concurrency Conflict',
          message: 'The loan record was updated by a concurrent request. Please retry.',
          code: 'CONCURRENCY_CONFLICT',
        });
      }
      throw err;
    }
  });

  // POST /api/repayments/:transactionId/reverse - Reverse a transaction
  server.post('/:transactionId/reverse', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { transactionId } = request.params as { transactionId: string };
    const { reason } = (request.body as { reason?: string }) || {};

    const originalTx = await prisma.transaction.findFirst({
      where: { id: transactionId, organizationId: orgId },
      include: { loan: true },
    });

    if (!originalTx) {
      return reply.status(404).send({
        error: 'Not Found',
        message: `Transaction with ID '${transactionId}' not found.`,
      });
    }

    if (originalTx.isReversed) {
      return reply.status(400).send({
        error: 'Already Reversed',
        message: 'This transaction has already been reversed.',
        code: 'TRANSACTION_ALREADY_REVERSED',
      });
    }

    if (originalTx.type === 'DISBURSEMENT' || originalTx.type === 'REVERSAL') {
      return reply.status(400).send({
        error: 'Invalid Reversal Target',
        message: `Transactions of type '${originalTx.type}' cannot be reversed directly.`,
      });
    }

    const txnCount = await prisma.transaction.count({ where: { organizationId: orgId } });
    const reversalTxNumber = `TXN-2026-${String(txnCount + 1).padStart(4, '0')}`;

    const reversalResult = await prisma.$transaction(async (tx) => {
      // Mark original transaction as reversed
      await tx.transaction.update({
        where: { id: originalTx.id },
        data: { isReversed: true },
      });

      // Restore loan balances
      const restoredPrincipal = roundCurrency(originalTx.loan.outstandingPrincipal + originalTx.principalPortion);
      const restoredInterest = roundCurrency(originalTx.loan.outstandingInterest + originalTx.interestPortion);

      const updatedLoan = await tx.loan.update({
        where: { id: originalTx.loanId },
        data: {
          outstandingPrincipal: restoredPrincipal,
          outstandingInterest: restoredInterest,
          totalPaidPrincipal: roundCurrency(originalTx.loan.totalPaidPrincipal - originalTx.principalPortion),
          totalPaidInterest: roundCurrency(originalTx.loan.totalPaidInterest - originalTx.interestPortion),
          status: 'ACTIVE',
          version: { increment: 1 },
        },
      });

      // Write compensating REVERSAL transaction into the ledger
      const reversalTx = await tx.transaction.create({
        data: {
          organizationId: orgId,
          loanId: originalTx.loanId,
          transactionNumber: reversalTxNumber,
          idempotencyKey: `REV-${originalTx.transactionNumber}`,
          type: 'REVERSAL',
          amount: -originalTx.amount,
          principalPortion: -originalTx.principalPortion,
          interestPortion: -originalTx.interestPortion,
          feePortion: -originalTx.feePortion,
          balanceAfter: restoredPrincipal,
          paymentMethod: originalTx.paymentMethod,
          reversalOfTransactionId: originalTx.id,
          referenceNote: `Reversal of ${originalTx.transactionNumber}: ${reason || 'Customer requested reversal'}`,
          processedBy: request.user!.userId,
        },
      });

      await tx.auditLog.create({
        data: {
          organizationId: orgId,
          userId: request.user!.userId,
          action: 'PAYMENT_REVERSED',
          entityType: 'TRANSACTION',
          entityId: reversalTx.id,
          details: JSON.stringify({
            originalTransactionId: originalTx.id,
            restoredPrincipal,
            amount: originalTx.amount,
          }),
        },
      });

      return { reversalTx, updatedLoan };
    });

    return reply.send({
      message: 'Transaction successfully reversed and ledger reconciled.',
      reversalTransaction: reversalResult.reversalTx,
      loan: reversalResult.updatedLoan,
    });
  });
};
