import { FastifyInstance, FastifyPluginAsync } from 'fastify';
import prisma from '../../db.js';
import { authenticate } from '../../middleware/auth.js';
import { config } from '../../config.js';
import { roundCurrency } from '../../calculations/financialEngine.js';

export const aiRoutes: FastifyPluginAsync = async (server: FastifyInstance) => {
  server.addHook('preHandler', authenticate);

  // GET /api/ai/status
  server.get('/status', async (request, reply) => {
    return reply.send({
      enabled: config.AI_SUMMARY_ENABLED,
      service: 'FINCORE-Insight-Engine-v1',
      version: '1.0.0',
    });
  });

  // POST /api/ai/financial-summary - Generates narrative executive summary
  server.post('/financial-summary', async (request, reply) => {
    if (!config.AI_SUMMARY_ENABLED) {
      return reply.status(503).send({
        error: 'Service Disabled',
        message: 'AI summary feature is currently disabled in configuration.',
      });
    }

    const orgId = request.user!.organizationId;
    const { injectHallucination = false } = (request.body as { injectHallucination?: boolean }) || {};

    const [loans, transactions, org] = await Promise.all([
      prisma.loan.findMany({ where: { organizationId: orgId } }),
      prisma.transaction.findMany({ where: { organizationId: orgId, isReversed: false } }),
      prisma.organization.findUnique({ where: { id: orgId } }),
    ]);

    const authoritativeDisbursed = roundCurrency(
      loans
        .filter((l) => l.status === 'ACTIVE' || l.status === 'CLOSED')
        .reduce((sum, l) => sum + l.principalAmount, 0)
    );

    const authoritativeOutstanding = roundCurrency(
      loans.reduce((sum, l) => sum + l.outstandingPrincipal, 0)
    );

    const authoritativeInterestCollected = roundCurrency(
      loans.reduce((sum, l) => sum + l.totalPaidInterest, 0)
    );

    const activeCount = loans.filter((l) => l.status === 'ACTIVE').length;
    const closedCount = loans.filter((l) => l.status === 'CLOSED').length;

    // Numbers used in narrative (intentionally corrupted if hallucination injected for test demonstration)
    const claimedDisbursed = injectHallucination
      ? roundCurrency(authoritativeDisbursed * 1.35 + 5000) // hallucinated!
      : authoritativeDisbursed;

    const claimedOutstanding = injectHallucination
      ? roundCurrency(authoritativeOutstanding * 0.7) // hallucinated!
      : authoritativeOutstanding;

    const narrative = `Executive Financial Brief for ${org?.name || 'Organization'}:
The portfolio holds ${activeCount} active facilities and ${closedCount} closed loans.
Total capital disbursed stands at $${claimedDisbursed.toLocaleString('en-US', { minimumFractionDigits: 2 })},
with an aggregate outstanding principal of $${claimedOutstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}.
Cumulative interest collected to date is $${authoritativeInterestCollected.toLocaleString('en-US', { minimumFractionDigits: 2 })}.
Portfolio health remains stable with zero critical defaults noted in the current observation window.`;

    return reply.send({
      summaryText: narrative,
      authoritativeData: {
        totalDisbursed: authoritativeDisbursed,
        totalOutstanding: authoritativeOutstanding,
        totalInterestCollected: authoritativeInterestCollected,
        activeLoansCount: activeCount,
        closedLoansCount: closedCount,
      },
      claimedData: {
        totalDisbursed: claimedDisbursed,
        totalOutstanding: claimedOutstanding,
        totalInterestCollected: authoritativeInterestCollected,
      },
      hallucinationSimulated: injectHallucination,
      generatedAt: new Date().toISOString(),
    });
  });

  // POST /api/ai/validate-summary - Independent validation oracle for AI financial narrative
  server.post('/validate-summary', async (request, reply) => {
    const orgId = request.user!.organizationId;
    const { claimedData, summaryText } = request.body as {
      claimedData?: {
        totalDisbursed?: number;
        totalOutstanding?: number;
        totalInterestCollected?: number;
      };
      summaryText?: string;
    };

    if (!claimedData) {
      return reply.status(400).send({
        error: 'Bad Request',
        message: 'claimedData is required for verification.',
      });
    }

    // Retrieve authoritative figures directly from source-of-truth database
    const loans = await prisma.loan.findMany({ where: { organizationId: orgId } });

    const trueDisbursed = roundCurrency(
      loans
        .filter((l) => l.status === 'ACTIVE' || l.status === 'CLOSED')
        .reduce((sum, l) => sum + l.principalAmount, 0)
    );

    const trueOutstanding = roundCurrency(
      loans.reduce((sum, l) => sum + l.outstandingPrincipal, 0)
    );

    const trueInterestCollected = roundCurrency(
      loans.reduce((sum, l) => sum + l.totalPaidInterest, 0)
    );

    const anomalies: string[] = [];

    if (claimedData.totalDisbursed !== undefined) {
      const diff = Math.abs(claimedData.totalDisbursed - trueDisbursed);
      if (diff > 0.05) {
        anomalies.push(
          `Hallucinated totalDisbursed: Claimed $${claimedData.totalDisbursed}, Authoritative DB value is $${trueDisbursed} (Variance: $${roundCurrency(diff)})`
        );
      }
    }

    if (claimedData.totalOutstanding !== undefined) {
      const diff = Math.abs(claimedData.totalOutstanding - trueOutstanding);
      if (diff > 0.05) {
        anomalies.push(
          `Hallucinated totalOutstanding: Claimed $${claimedData.totalOutstanding}, Authoritative DB value is $${trueOutstanding} (Variance: $${roundCurrency(diff)})`
        );
      }
    }

    if (claimedData.totalInterestCollected !== undefined) {
      const diff = Math.abs(claimedData.totalInterestCollected - trueInterestCollected);
      if (diff > 0.05) {
        anomalies.push(
          `Hallucinated totalInterestCollected: Claimed $${claimedData.totalInterestCollected}, Authoritative DB value is $${trueInterestCollected} (Variance: $${roundCurrency(diff)})`
        );
      }
    }

    const isValid = anomalies.length === 0;

    return reply.send({
      validationResult: isValid ? 'PASSED' : 'FAILED_HALLUCINATION_DETECTED',
      isValid,
      anomaliesCount: anomalies.length,
      anomalies,
      authoritativeTruth: {
        totalDisbursed: trueDisbursed,
        totalOutstanding: trueOutstanding,
        totalInterestCollected: trueInterestCollected,
      },
      verifiedAt: new Date().toISOString(),
    });
  });
};
