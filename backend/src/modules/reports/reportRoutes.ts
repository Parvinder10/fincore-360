import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';
import { roundCurrency, FinancialCalculationEngine } from '../../calculations/financialEngine.js';

export const reportRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // GET /api/reports/portfolio-summary
  server.get('/portfolio-summary', async (request, reply) => {
    const orgId = request.user!.organizationId;

    const [loans, transactions, customersCount] = await Promise.all([
      prisma.loan.findMany({ where: { organizationId: orgId } }),
      prisma.transaction.findMany({ where: { organizationId: orgId, isReversed: false } }),
      prisma.customer.count({ where: { organizationId: orgId } }),
    ]);

    const totalLoansCount = loans.length;
    const activeLoans = loans.filter((l) => l.status === 'ACTIVE');
    const closedLoans = loans.filter((l) => l.status === 'CLOSED');
    const pendingLoans = loans.filter((l) => l.status === 'PENDING_APPROVAL');
    const defaultedLoans = loans.filter((l) => l.status === 'DEFAULTED');

    const totalDisbursed = roundCurrency(
      loans
        .filter((l) => l.status === 'ACTIVE' || l.status === 'CLOSED')
        .reduce((sum, l) => sum + l.principalAmount, 0)
    );

    const totalOutstandingPrincipal = roundCurrency(
      loans.reduce((sum, l) => sum + l.outstandingPrincipal, 0)
    );

    const totalOutstandingInterest = roundCurrency(
      loans.reduce((sum, l) => sum + l.outstandingInterest, 0)
    );

    const totalPrincipalCollected = roundCurrency(
      loans.reduce((sum, l) => sum + l.totalPaidPrincipal, 0)
    );

    const totalInterestCollected = roundCurrency(
      loans.reduce((sum, l) => sum + l.totalPaidInterest, 0)
    );

    const defaultRate =
      totalLoansCount > 0
        ? roundCurrency((defaultedLoans.length / totalLoansCount) * 100)
        : 0;

    return reply.send({
      summary: {
        totalCustomers: customersCount,
        totalLoans: totalLoansCount,
        activeLoansCount: activeLoans.length,
        closedLoansCount: closedLoans.length,
        pendingLoansCount: pendingLoans.length,
        defaultedLoansCount: defaultedLoans.length,
        totalDisbursed,
        totalOutstandingPrincipal,
        totalOutstandingInterest,
        totalPrincipalCollected,
        totalInterestCollected,
        defaultRate,
      },
      asOfDate: new Date().toISOString(),
    });
  });

  // GET /api/reports/reconciliation - Independent double-entry ledger balance check
  server.get('/reconciliation', async (request, reply) => {
    const orgId = request.user!.organizationId;

    // 1. Ledger transactions
    const transactions = await prisma.transaction.findMany({
      where: { organizationId: orgId, isReversed: false },
    });

    const totalDisbursedFromLedger = roundCurrency(
      transactions
        .filter((t) => t.type === 'DISBURSEMENT')
        .reduce((sum, t) => sum + t.principalPortion, 0)
    );

    const totalPrincipalRepaidFromLedger = roundCurrency(
      transactions
        .filter((t) => t.type === 'REPAYMENT' || t.type === 'PARTIAL_REPAYMENT')
        .reduce((sum, t) => sum + t.principalPortion, 0)
    );

    const expectedOutstandingFromLedger = roundCurrency(
      totalDisbursedFromLedger - totalPrincipalRepaidFromLedger
    );

    // 2. Active Loan entities balance
    const activeLoans = await prisma.loan.findMany({
      where: {
        organizationId: orgId,
        status: { in: ['ACTIVE', 'CLOSED', 'DEFAULTED'] },
      },
    });

    const actualOutstandingFromLoans = roundCurrency(
      activeLoans.reduce((sum, l) => sum + l.outstandingPrincipal, 0)
    );

    const discrepancy = roundCurrency(
      Math.abs(expectedOutstandingFromLedger - actualOutstandingFromLoans)
    );

    const isBalanced = discrepancy < 0.02; // penny tolerance for floating rounding

    return reply.send({
      status: isBalanced ? 'BALANCED' : 'DISCREPANCY_DETECTED',
      ledgerAudit: {
        totalDisbursedFromLedger,
        totalPrincipalRepaidFromLedger,
        expectedOutstandingFromLedger,
      },
      loanMasterRecord: {
        actualOutstandingFromLoans,
      },
      discrepancy,
      isBalanced,
      rule: 'Ledger Disbursements - Ledger Principal Repayments == Sum of Outstanding Loan Balances',
      checkedAt: new Date().toISOString(),
    });
  });

  // GET /api/reports/delinquency
  server.get('/delinquency', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const now = new Date();

    const overdueSchedules = await prisma.repaymentSchedule.findMany({
      where: {
        loan: { organizationId: orgId, status: 'ACTIVE' },
        dueDate: { lt: now },
        status: { not: 'PAID' },
      },
      include: {
        loan: {
          include: {
            customer: true,
          },
        },
      },
      orderBy: { dueDate: 'asc' },
    });

    const delinquencies = overdueSchedules.map((item) => {
      const penaltyInfo = FinancialCalculationEngine.calculateLatePenalty(
        item.dueDate,
        now,
        item.emi
      );

      return {
        scheduleId: item.id,
        loanId: item.loanId,
        loanNumber: item.loan.loanNumber,
        customerName: `${item.loan.customer.firstName} ${item.loan.customer.lastName}`,
        installmentNumber: item.installmentNumber,
        dueDate: item.dueDate.toISOString().split('T')[0],
        emiDue: item.emi,
        paidSoFar: item.paidAmount,
        remainingDue: roundCurrency(item.emi - item.paidAmount),
        daysPastDue: penaltyInfo.daysPastDue,
        assessedPenalty: penaltyInfo.penaltyAmount,
      };
    });

    const totalOverdueAmount = roundCurrency(
      delinquencies.reduce((sum, d) => sum + d.remainingDue, 0)
    );

    const totalPenalties = roundCurrency(
      delinquencies.reduce((sum, d) => sum + d.assessedPenalty, 0)
    );

    return reply.send({
      delinquencies,
      totalDelinquenciesCount: delinquencies.length,
      totalOverdueAmount,
      totalPenalties,
    });
  });
};
