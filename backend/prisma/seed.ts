import { PrismaClient } from '@prisma/client';
import bcrypt from 'bcryptjs';
import { FinancialCalculationEngine } from '../src/calculations/financialEngine.js';

const prisma = new PrismaClient();

async function main() {
  console.log('[Seed] Clearing existing records for clean state...');
  await prisma.transaction.deleteMany();
  await prisma.repaymentSchedule.deleteMany();
  await prisma.loan.deleteMany();
  await prisma.customer.deleteMany();
  await prisma.auditLog.deleteMany();
  await prisma.user.deleteMany();
  await prisma.organization.deleteMany();

  const passwordHash = await bcrypt.hash('Password@123456', 10);
  const adminHash = await bcrypt.hash('Admin@123456', 10);
  const officerHash = await bcrypt.hash('Officer@123456', 10);
  const auditorHash = await bcrypt.hash('Auditor@123456', 10);

  console.log('[Seed] Creating Organizations...');
  const orgAlpha = await prisma.organization.create({
    data: {
      name: 'Alpha Financial Global',
      code: 'ORG-ALPHA',
    },
  });

  const orgBeta = await prisma.organization.create({
    data: {
      name: 'Beta Lending Group (Tenant 2)',
      code: 'ORG-BETA',
    },
  });

  console.log('[Seed] Creating Users...');
  const adminUser = await prisma.user.create({
    data: {
      organizationId: orgAlpha.id,
      email: 'admin@fincore360.com',
      passwordHash: adminHash,
      name: 'Parvinder Admin',
      role: 'ADMIN',
    },
  });

  const loanOfficer = await prisma.user.create({
    data: {
      organizationId: orgAlpha.id,
      email: 'officer@fincore360.com',
      passwordHash: officerHash,
      name: 'Sarah Jenkins',
      role: 'LOAN_OFFICER',
    },
  });

  const auditorUser = await prisma.user.create({
    data: {
      organizationId: orgAlpha.id,
      email: 'auditor@fincore360.com',
      passwordHash: auditorHash,
      name: 'Marcus Vance',
      role: 'AUDITOR',
    },
  });

  const standardUser = await prisma.user.create({
    data: {
      organizationId: orgAlpha.id,
      email: 'user@fincore360.com',
      passwordHash,
      name: 'Elena Rostova',
      role: 'STANDARD_USER',
    },
  });

  // Tenant 2 user for multi-tenancy isolation testing
  await prisma.user.create({
    data: {
      organizationId: orgBeta.id,
      email: 'tenant2@betalending.com',
      passwordHash,
      name: 'Beta Isolation User',
      role: 'ADMIN',
    },
  });

  console.log('[Seed] Creating Customers for Alpha Financial...');
  const cust1 = await prisma.customer.create({
    data: {
      organizationId: orgAlpha.id,
      customerNumber: 'CUST-10001',
      firstName: 'David',
      lastName: 'Miller',
      email: 'david.miller@example.com',
      phone: '+1-555-019-2831',
      creditScore: 745,
      employmentStatus: 'EMPLOYED',
      annualIncome: 92000,
      kycStatus: 'VERIFIED',
    },
  });

  const cust2 = await prisma.customer.create({
    data: {
      organizationId: orgAlpha.id,
      customerNumber: 'CUST-10002',
      firstName: 'Sophia',
      lastName: 'Chen',
      email: 'sophia.chen@example.com',
      phone: '+1-555-014-9921',
      creditScore: 810,
      employmentStatus: 'SELF_EMPLOYED',
      annualIncome: 135000,
      kycStatus: 'VERIFIED',
    },
  });

  const cust3 = await prisma.customer.create({
    data: {
      organizationId: orgAlpha.id,
      customerNumber: 'CUST-10003',
      firstName: 'Michael',
      lastName: 'Rodriguez',
      email: 'michael.r@example.com',
      phone: '+1-555-018-4412',
      creditScore: 620,
      employmentStatus: 'EMPLOYED',
      annualIncome: 54000,
      kycStatus: 'PENDING',
    },
  });

  const cust4 = await prisma.customer.create({
    data: {
      organizationId: orgAlpha.id,
      customerNumber: 'CUST-10004',
      firstName: 'Emily',
      lastName: 'Watson',
      email: 'emily.w@example.com',
      phone: '+1-555-017-7723',
      creditScore: 780,
      employmentStatus: 'BUSINESS',
      annualIncome: 180000,
      kycStatus: 'VERIFIED',
    },
  });

  // Customer in Tenant 2 for isolation tests
  await prisma.customer.create({
    data: {
      organizationId: orgBeta.id,
      customerNumber: 'CUST-99999',
      firstName: 'Tenant2',
      lastName: 'Customer',
      email: 'secret@tenant2.com',
      phone: '+1-555-999-0000',
      creditScore: 700,
      employmentStatus: 'EMPLOYED',
      annualIncome: 75000,
      kycStatus: 'VERIFIED',
    },
  });

  console.log('[Seed] Creating Loans, Schedules and Ledger Transactions...');

  // 1. ACTIVE LOAN: David Miller ($10,000 at 9.5% for 12 months)
  const loan1Params = {
    principalAmount: 10000,
    annualInterestRate: 9.5,
    termMonths: 12,
    disbursementDate: new Date('2026-01-01'),
    firstPaymentDate: new Date('2026-02-01'),
  };
  const loan1Schedule = FinancialCalculationEngine.generateSchedule(loan1Params);

  const loan1 = await prisma.loan.create({
    data: {
      organizationId: orgAlpha.id,
      customerId: cust1.id,
      loanNumber: 'LN-2026-0001',
      principalAmount: loan1Params.principalAmount,
      annualInterestRate: loan1Params.annualInterestRate,
      termMonths: loan1Params.termMonths,
      monthlyEMI: loan1Schedule.monthlyEMI,
      totalInterest: loan1Schedule.totalInterest,
      totalPayable: loan1Schedule.totalPayable,
      disbursementDate: loan1Params.disbursementDate,
      firstPaymentDate: loan1Params.firstPaymentDate,
      status: 'ACTIVE',
      outstandingPrincipal: loan1Schedule.schedule[1].endingBalance,
      outstandingInterest: FinancialCalculationEngine.generateSchedule(loan1Params).totalInterest - (loan1Schedule.schedule[0].interestAmount + loan1Schedule.schedule[1].interestAmount),
      totalPaidPrincipal: loan1Schedule.schedule[0].principalAmount + loan1Schedule.schedule[1].principalAmount,
      totalPaidInterest: loan1Schedule.schedule[0].interestAmount + loan1Schedule.schedule[1].interestAmount,
      totalLateFees: 0,
      version: 1,
    },
  });

  // Create Disbursement Transaction
  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan1.id,
      transactionNumber: 'TXN-2026-0001',
      idempotencyKey: 'IDEMP-DISB-LN001',
      type: 'DISBURSEMENT',
      amount: 10000,
      principalPortion: 10000,
      interestPortion: 0,
      feePortion: 0,
      balanceAfter: 10000,
      paymentMethod: 'BANK_TRANSFER',
      referenceNote: 'Initial loan disbursement',
      processedBy: adminUser.id,
      createdAt: new Date('2026-01-01'),
    },
  });

  // Create Amortization installments and record 2 payments
  for (const item of loan1Schedule.schedule) {
    let status = 'PENDING';
    let paidAmount = 0;
    let paidDate: Date | null = null;

    if (item.installmentNumber === 1) {
      status = 'PAID';
      paidAmount = item.emi;
      paidDate = new Date('2026-02-01');
    } else if (item.installmentNumber === 2) {
      status = 'PAID';
      paidAmount = item.emi;
      paidDate = new Date('2026-03-01');
    }

    await prisma.repaymentSchedule.create({
      data: {
        loanId: loan1.id,
        installmentNumber: item.installmentNumber,
        dueDate: new Date(item.dueDate),
        beginningBalance: item.beginningBalance,
        emi: item.emi,
        principalAmount: item.principalAmount,
        interestAmount: item.interestAmount,
        endingBalance: item.endingBalance,
        paidAmount,
        status,
        paidDate,
      },
    });
  }

  // Record Repayment Transactions for Month 1 & Month 2
  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan1.id,
      transactionNumber: 'TXN-2026-0002',
      idempotencyKey: 'IDEMP-REPAY-LN001-01',
      type: 'REPAYMENT',
      amount: loan1Schedule.monthlyEMI,
      principalPortion: loan1Schedule.schedule[0].principalAmount,
      interestPortion: loan1Schedule.schedule[0].interestAmount,
      feePortion: 0,
      balanceAfter: loan1Schedule.schedule[0].endingBalance,
      paymentMethod: 'ACH',
      referenceNote: 'Installment #1 Repayment',
      processedBy: adminUser.id,
      createdAt: new Date('2026-02-01'),
    },
  });

  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan1.id,
      transactionNumber: 'TXN-2026-0003',
      idempotencyKey: 'IDEMP-REPAY-LN001-02',
      type: 'REPAYMENT',
      amount: loan1Schedule.monthlyEMI,
      principalPortion: loan1Schedule.schedule[1].principalAmount,
      interestPortion: loan1Schedule.schedule[1].interestAmount,
      feePortion: 0,
      balanceAfter: loan1Schedule.schedule[1].endingBalance,
      paymentMethod: 'ACH',
      referenceNote: 'Installment #2 Repayment',
      processedBy: adminUser.id,
      createdAt: new Date('2026-03-01'),
    },
  });

  // 2. PENDING APPROVAL LOAN: Sophia Chen ($25,000 at 11.0% for 24 months)
  const loan2Params = {
    principalAmount: 25000,
    annualInterestRate: 11.0,
    termMonths: 24,
    disbursementDate: new Date('2026-04-01'),
    firstPaymentDate: new Date('2026-05-01'),
  };
  const loan2Schedule = FinancialCalculationEngine.generateSchedule(loan2Params);

  const loan2 = await prisma.loan.create({
    data: {
      organizationId: orgAlpha.id,
      customerId: cust2.id,
      loanNumber: 'LN-2026-0002',
      principalAmount: loan2Params.principalAmount,
      annualInterestRate: loan2Params.annualInterestRate,
      termMonths: loan2Params.termMonths,
      monthlyEMI: loan2Schedule.monthlyEMI,
      totalInterest: loan2Schedule.totalInterest,
      totalPayable: loan2Schedule.totalPayable,
      disbursementDate: loan2Params.disbursementDate,
      firstPaymentDate: loan2Params.firstPaymentDate,
      status: 'PENDING_APPROVAL',
      outstandingPrincipal: 25000,
      outstandingInterest: loan2Schedule.totalInterest,
      totalPaidPrincipal: 0,
      totalPaidInterest: 0,
      totalLateFees: 0,
      version: 1,
    },
  });

  for (const item of loan2Schedule.schedule) {
    await prisma.repaymentSchedule.create({
      data: {
        loanId: loan2.id,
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

  // 3. ZERO-INTEREST PROMOTIONAL LOAN: Michael Rodriguez ($1,200 at 0% for 12 months)
  const loan3Params = {
    principalAmount: 1200,
    annualInterestRate: 0,
    termMonths: 12,
    disbursementDate: new Date('2026-01-15'),
    firstPaymentDate: new Date('2026-02-15'),
  };
  const loan3Schedule = FinancialCalculationEngine.generateSchedule(loan3Params);

  const loan3 = await prisma.loan.create({
    data: {
      organizationId: orgAlpha.id,
      customerId: cust3.id,
      loanNumber: 'LN-2026-0003',
      principalAmount: loan3Params.principalAmount,
      annualInterestRate: loan3Params.annualInterestRate,
      termMonths: loan3Params.termMonths,
      monthlyEMI: loan3Schedule.monthlyEMI,
      totalInterest: 0,
      totalPayable: 1200,
      disbursementDate: loan3Params.disbursementDate,
      firstPaymentDate: loan3Params.firstPaymentDate,
      status: 'ACTIVE',
      outstandingPrincipal: 1200,
      outstandingInterest: 0,
      totalPaidPrincipal: 0,
      totalPaidInterest: 0,
      totalLateFees: 0,
      version: 1,
    },
  });

  // Disbursement Transaction for Loan 3
  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan3.id,
      transactionNumber: 'TXN-2026-0004',
      idempotencyKey: 'IDEMP-DISB-LN003',
      type: 'DISBURSEMENT',
      amount: 1200,
      principalPortion: 1200,
      interestPortion: 0,
      feePortion: 0,
      balanceAfter: 1200,
      paymentMethod: 'INTERNAL_TRANSFER',
      referenceNote: 'Promotional zero-interest facility disbursement',
      processedBy: adminUser.id,
      createdAt: new Date('2026-01-15'),
    },
  });

  for (const item of loan3Schedule.schedule) {
    await prisma.repaymentSchedule.create({
      data: {
        loanId: loan3.id,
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

  // 4. CLOSED / FULLY PAID LOAN: Emily Watson ($5,000 at 8.0% for 6 months)
  const loan4Params = {
    principalAmount: 5000,
    annualInterestRate: 8.0,
    termMonths: 6,
    disbursementDate: new Date('2025-06-01'),
    firstPaymentDate: new Date('2025-07-01'),
  };
  const loan4Schedule = FinancialCalculationEngine.generateSchedule(loan4Params);

  const loan4 = await prisma.loan.create({
    data: {
      organizationId: orgAlpha.id,
      customerId: cust4.id,
      loanNumber: 'LN-2025-0004',
      principalAmount: 5000,
      annualInterestRate: 8.0,
      termMonths: 6,
      monthlyEMI: loan4Schedule.monthlyEMI,
      totalInterest: loan4Schedule.totalInterest,
      totalPayable: loan4Schedule.totalPayable,
      disbursementDate: loan4Params.disbursementDate,
      firstPaymentDate: loan4Params.firstPaymentDate,
      status: 'CLOSED',
      outstandingPrincipal: 0,
      outstandingInterest: 0,
      totalPaidPrincipal: 5000,
      totalPaidInterest: loan4Schedule.totalInterest,
      totalLateFees: 0,
      version: 1,
    },
  });

  // Disbursement Transaction for Loan 4
  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan4.id,
      transactionNumber: 'TXN-2025-0001',
      idempotencyKey: 'IDEMP-DISB-LN004',
      type: 'DISBURSEMENT',
      amount: 5000,
      principalPortion: 5000,
      interestPortion: 0,
      feePortion: 0,
      balanceAfter: 5000,
      paymentMethod: 'BANK_TRANSFER',
      referenceNote: 'Disbursement of facility LN-2025-0004',
      processedBy: adminUser.id,
      createdAt: new Date('2025-06-01'),
    },
  });

  // Settlement Full Repayment Transaction for Loan 4
  await prisma.transaction.create({
    data: {
      organizationId: orgAlpha.id,
      loanId: loan4.id,
      transactionNumber: 'TXN-2025-0002',
      idempotencyKey: 'IDEMP-CLOSE-LN004',
      type: 'REPAYMENT',
      amount: loan4Schedule.totalPayable,
      principalPortion: 5000,
      interestPortion: loan4Schedule.totalInterest,
      feePortion: 0,
      balanceAfter: 0,
      paymentMethod: 'BANK_TRANSFER',
      referenceNote: 'Full payoff settlement for LN-2025-0004',
      processedBy: adminUser.id,
      createdAt: new Date('2025-12-01'),
    },
  });

  // Audit Logs
  await prisma.auditLog.create({
    data: {
      organizationId: orgAlpha.id,
      userId: adminUser.id,
      action: 'SYSTEM_INITIALIZATION',
      entityType: 'ORGANIZATION',
      entityId: orgAlpha.id,
      details: JSON.stringify({ message: 'Seed financial data initialized successfully' }),
    },
  });

  console.log('[Seed] Database successfully populated with realistic fintech portfolio data!');
}

main()
  .catch((e) => {
    console.error('[Seed] Error during seeding:', e);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
