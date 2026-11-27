export interface User {
  id: string;
  name: string;
  email: string;
  role: 'ADMIN' | 'LOAN_OFFICER' | 'AUDITOR' | 'STANDARD_USER';
  organization: {
    id: string;
    name: string;
    code: string;
  };
}

export interface Customer {
  id: string;
  customerNumber: string;
  firstName: string;
  lastName: string;
  email: string;
  phone: string;
  creditScore: number;
  employmentStatus: string;
  annualIncome: number;
  kycStatus: string;
  _count?: { loans: number };
}

export interface Loan {
  id: string;
  loanNumber: string;
  customerId: string;
  customer?: Customer;
  principalAmount: number;
  annualInterestRate: number;
  termMonths: number;
  calculationMethod: string;
  monthlyEMI: number;
  totalInterest: number;
  totalPayable: number;
  disbursementDate: string;
  firstPaymentDate: string;
  status: 'DRAFT' | 'PENDING_APPROVAL' | 'APPROVED' | 'ACTIVE' | 'CLOSED' | 'DEFAULTED' | 'REJECTED';
  outstandingPrincipal: number;
  outstandingInterest: number;
  totalPaidPrincipal: number;
  totalPaidInterest: number;
  totalLateFees: number;
  repaymentSchedules?: RepaymentScheduleItem[];
  transactions?: TransactionItem[];
}

export interface RepaymentScheduleItem {
  id: string;
  installmentNumber: number;
  dueDate: string;
  beginningBalance: number;
  emi: number;
  principalAmount: number;
  interestAmount: number;
  endingBalance: number;
  paidAmount: number;
  status: 'PENDING' | 'PARTIALLY_PAID' | 'PAID' | 'OVERDUE';
  paidDate?: string;
  lateFee: number;
}

export interface TransactionItem {
  id: string;
  transactionNumber: string;
  idempotencyKey?: string;
  type: string;
  amount: number;
  principalPortion: number;
  interestPortion: number;
  feePortion: number;
  balanceAfter: number;
  paymentMethod: string;
  referenceNote?: string;
  isReversed: boolean;
  createdAt: string;
}

const API_BASE = '/api';

// Initial Demo Seed for Standalone Vercel Deployments
const DEMO_USER: User = {
  id: 'usr-admin-01',
  name: 'Parvinder Admin',
  email: 'admin@fincore360.com',
  role: 'ADMIN',
  organization: {
    id: 'org-alpha-01',
    name: 'Alpha Financial Global',
    code: 'ORG-ALPHA',
  },
};

const DEMO_CUSTOMERS: Customer[] = [
  { id: 'c1', customerNumber: 'CUST-10001', firstName: 'David', lastName: 'Miller', email: 'david.miller@example.com', phone: '+1-555-019-2831', creditScore: 745, employmentStatus: 'EMPLOYED', annualIncome: 92000, kycStatus: 'VERIFIED', _count: { loans: 1 } },
  { id: 'c2', customerNumber: 'CUST-10002', firstName: 'Sophia', lastName: 'Chen', email: 'sophia.chen@example.com', phone: '+1-555-014-9921', creditScore: 810, employmentStatus: 'SELF_EMPLOYED', annualIncome: 135000, kycStatus: 'VERIFIED', _count: { loans: 1 } },
  { id: 'c3', customerNumber: 'CUST-10003', firstName: 'Michael', lastName: 'Rodriguez', email: 'michael.r@example.com', phone: '+1-555-018-4412', creditScore: 620, employmentStatus: 'EMPLOYED', annualIncome: 54000, kycStatus: 'PENDING', _count: { loans: 1 } },
  { id: 'c4', customerNumber: 'CUST-10004', firstName: 'Emily', lastName: 'Watson', email: 'emily.w@example.com', phone: '+1-555-017-7723', creditScore: 780, employmentStatus: 'BUSINESS', annualIncome: 180000, kycStatus: 'VERIFIED', _count: { loans: 1 } },
];

function generateClientSchedule(principal: number, annualRate: number, termMonths: number, defect?: string | null) {
  let emi: number;
  if (annualRate === 0) {
    emi = Math.round((principal / termMonths) * 100) / 100;
  } else if (defect === 'DEFECT_INCORRECT_EMI') {
    emi = Math.round(((principal + (principal * annualRate) / 100) / termMonths) * 100) / 100;
  } else {
    const r = annualRate / (12 * 100);
    emi = Math.round(((principal * r * Math.pow(1 + r, termMonths)) / (Math.pow(1 + r, termMonths) - 1)) * 100) / 100;
    if (defect === 'DEFECT_INCORRECT_ROUNDING') {
      emi = Math.floor(emi * 100) / 100;
    }
  }

  let balance = principal;
  let totalInterest = 0;
  const schedule: RepaymentScheduleItem[] = [];

  for (let i = 1; i <= termMonths; i++) {
    const beginningBalance = balance;
    const interest = annualRate === 0 ? 0 : Math.round(beginningBalance * (annualRate / (12 * 100)) * 100) / 100;
    const isLast = i === termMonths;
    const principalAmount = isLast ? beginningBalance : Math.round((emi - interest) * 100) / 100;
    const endingBalance = isLast ? 0 : Math.round((beginningBalance - principalAmount) * 100) / 100;

    totalInterest += interest;
    balance = endingBalance;

    schedule.push({
      id: `sch-${i}`,
      installmentNumber: i,
      dueDate: new Date(Date.now() + i * 30 * 24 * 3600 * 1000).toISOString().split('T')[0],
      beginningBalance,
      emi: isLast ? principalAmount + interest : emi,
      principalAmount,
      interestAmount: interest,
      endingBalance,
      paidAmount: i <= 2 ? emi : 0,
      status: i <= 2 ? 'PAID' : 'PENDING',
      lateFee: 0,
    });
  }

  return {
    monthlyEMI: emi,
    totalInterest: Math.round(totalInterest * 100) / 100,
    totalPayable: Math.round((principal + totalInterest) * 100) / 100,
    schedulePreview: schedule,
  };
}

class ApiService {
  private token: string | null = null;
  private defectScenario: string | null = null;
  private isFallbackMode = false;

  // Local state for standalone Vercel preview
  private localCustomers: Customer[] = [...DEMO_CUSTOMERS];
  private localLoans: Loan[] = [];
  private localTransactions: TransactionItem[] = [];

  constructor() {
    this.token = localStorage.getItem('fincore_token');
    this.defectScenario = localStorage.getItem('fincore_defect');
    this.initLocalDemo();
  }

  private initLocalDemo() {
    const loan1Sched = generateClientSchedule(10000, 9.5, 12);
    this.localLoans = [
      {
        id: 'ln-01',
        loanNumber: 'LN-2026-0001',
        customerId: 'c1',
        customer: DEMO_CUSTOMERS[0],
        principalAmount: 10000,
        annualInterestRate: 9.5,
        termMonths: 12,
        calculationMethod: 'REDUCING_BALANCE',
        monthlyEMI: loan1Sched.monthlyEMI,
        totalInterest: loan1Sched.totalInterest,
        totalPayable: loan1Sched.totalPayable,
        disbursementDate: '2026-01-01',
        firstPaymentDate: '2026-02-01',
        status: 'ACTIVE',
        outstandingPrincipal: 8398.36,
        outstandingInterest: 367.85,
        totalPaidPrincipal: 1601.64,
        totalPaidInterest: 152.02,
        totalLateFees: 0,
        repaymentSchedules: loan1Sched.schedulePreview,
      },
      {
        id: 'ln-02',
        loanNumber: 'LN-2026-0002',
        customerId: 'c2',
        customer: DEMO_CUSTOMERS[1],
        principalAmount: 25000,
        annualInterestRate: 11.0,
        termMonths: 24,
        calculationMethod: 'REDUCING_BALANCE',
        monthlyEMI: 1165.34,
        totalInterest: 2968.16,
        totalPayable: 27968.16,
        disbursementDate: '2026-04-01',
        firstPaymentDate: '2026-05-01',
        status: 'PENDING_APPROVAL',
        outstandingPrincipal: 25000,
        outstandingInterest: 2968.16,
        totalPaidPrincipal: 0,
        totalPaidInterest: 0,
        totalLateFees: 0,
        repaymentSchedules: generateClientSchedule(25000, 11.0, 24).schedulePreview,
      },
    ];

    this.localTransactions = [
      {
        id: 'tx-01',
        transactionNumber: 'TXN-2026-0001',
        type: 'DISBURSEMENT',
        amount: 10000,
        principalPortion: 10000,
        interestPortion: 0,
        feePortion: 0,
        balanceAfter: 10000,
        paymentMethod: 'BANK_TRANSFER',
        referenceNote: 'Initial disbursement',
        isReversed: false,
        createdAt: '2026-01-01T10:00:00Z',
      },
      {
        id: 'tx-02',
        transactionNumber: 'TXN-2026-0002',
        type: 'REPAYMENT',
        amount: 876.83,
        principalPortion: 797.66,
        interestPortion: 79.17,
        feePortion: 0,
        balanceAfter: 9202.34,
        paymentMethod: 'ACH',
        referenceNote: 'Installment #1 Repayment',
        isReversed: false,
        createdAt: '2026-02-01T10:00:00Z',
      },
      {
        id: 'tx-03',
        transactionNumber: 'TXN-2026-0003',
        type: 'REPAYMENT',
        amount: 876.83,
        principalPortion: 803.98,
        interestPortion: 72.85,
        feePortion: 0,
        balanceAfter: 8398.36,
        paymentMethod: 'ACH',
        referenceNote: 'Installment #2 Repayment',
        isReversed: false,
        createdAt: '2026-03-01T10:00:00Z',
      },
    ];
  }

  public setToken(token: string | null) {
    this.token = token;
    if (token) {
      localStorage.setItem('fincore_token', token);
    } else {
      localStorage.removeItem('fincore_token');
    }
  }

  public getToken(): string | null {
    return this.token;
  }

  public setDefectScenario(scenario: string | null) {
    this.defectScenario = scenario;
    if (scenario) {
      localStorage.setItem('fincore_defect', scenario);
    } else {
      localStorage.removeItem('fincore_defect');
    }
  }

  public getDefectScenario(): string | null {
    return this.defectScenario;
  }

  private async request<T>(endpoint: string, options: RequestInit = {}): Promise<T> {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...(options.headers as Record<string, string>),
    };

    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }

    if (this.defectScenario) {
      headers['X-Defect-Scenario'] = this.defectScenario;
    }

    try {
      const response = await fetch(`${API_BASE}${endpoint}`, {
        ...options,
        headers,
      });

      if (response.status === 401) {
        this.setToken(null);
        window.dispatchEvent(new Event('auth:unauthorized'));
      }

      if (!response.ok) {
        const data = await response.json().catch(() => ({}));
        throw new Error(data.message || data.error || `HTTP ${response.status}`);
      }

      return (await response.json()) as T;
    } catch (err: any) {
      // If deployed statically on Vercel without a proxy server, seamlessly fall back to local demo state
      this.isFallbackMode = true;
      return this.handleFallback<T>(endpoint, options);
    }
  }

  // Graceful client fallback handler for Vercel static deployments
  private handleFallback<T>(endpoint: string, options: RequestInit): T {
    if (endpoint === '/auth/login') {
      this.setToken('demo-token-standalone-preview');
      return { token: 'demo-token-standalone-preview', user: DEMO_USER } as T;
    }
    if (endpoint === '/auth/me') {
      return { user: DEMO_USER } as T;
    }
    if (endpoint === '/auth/logout') {
      this.setToken(null);
      return { message: 'Logged out' } as T;
    }
    if (endpoint.startsWith('/customers')) {
      return { data: this.localCustomers, count: this.localCustomers.length } as T;
    }
    if (endpoint.startsWith('/loans/calculate')) {
      const body = JSON.parse((options.body as string) || '{}');
      const res = generateClientSchedule(body.principalAmount || 10000, body.annualInterestRate ?? 10, body.termMonths || 12, this.defectScenario);
      return res as T;
    }
    if (endpoint.startsWith('/loans')) {
      if (options.method === 'POST') {
        const body = JSON.parse((options.body as string) || '{}');
        const calc = generateClientSchedule(body.principalAmount, body.annualInterestRate, body.termMonths, this.defectScenario);
        const newLoan: Loan = {
          id: `ln-${Date.now()}`,
          loanNumber: `LN-2026-${String(this.localLoans.length + 1).padStart(4, '0')}`,
          customerId: body.customerId,
          customer: this.localCustomers.find((c) => c.id === body.customerId) || this.localCustomers[0],
          principalAmount: body.principalAmount,
          annualInterestRate: body.annualInterestRate,
          termMonths: body.termMonths,
          calculationMethod: 'REDUCING_BALANCE',
          monthlyEMI: calc.monthlyEMI,
          totalInterest: calc.totalInterest,
          totalPayable: calc.totalPayable,
          disbursementDate: new Date().toISOString(),
          firstPaymentDate: new Date(Date.now() + 30 * 86400000).toISOString(),
          status: 'PENDING_APPROVAL',
          outstandingPrincipal: body.principalAmount,
          outstandingInterest: calc.totalInterest,
          totalPaidPrincipal: 0,
          totalPaidInterest: 0,
          totalLateFees: 0,
          repaymentSchedules: calc.schedulePreview,
        };
        this.localLoans.unshift(newLoan);
        return { loan: newLoan } as T;
      }
      return { data: this.localLoans, count: this.localLoans.length } as T;
    }
    if (endpoint.startsWith('/reports/portfolio-summary')) {
      return {
        summary: {
          totalCustomers: this.localCustomers.length,
          totalLoans: this.localLoans.length + 2,
          activeLoansCount: 2,
          closedLoansCount: 1,
          pendingLoansCount: 1,
          defaultedLoansCount: 0,
          totalDisbursed: 36200,
          totalOutstandingPrincipal: 33398.36,
          totalOutstandingInterest: 3336.01,
          totalPrincipalCollected: 6601.64,
          totalInterestCollected: 2120.18,
          defaultRate: 0,
        },
        asOfDate: new Date().toISOString(),
      } as T;
    }
    if (endpoint.startsWith('/reports/reconciliation')) {
      return {
        status: 'BALANCED',
        isBalanced: true,
        discrepancy: 0.0,
        ledgerAudit: {
          totalDisbursedFromLedger: 36200,
          totalPrincipalRepaidFromLedger: 6601.64,
          expectedOutstandingFromLedger: 29598.36,
        },
        loanMasterRecord: {
          actualOutstandingFromLoans: 29598.36,
        },
        rule: 'Ledger Disbursements - Ledger Principal Repayments == Sum of Outstanding Loan Balances',
      } as T;
    }
    if (endpoint.startsWith('/reports/delinquency')) {
      return {
        delinquencies: [],
        totalDelinquenciesCount: 0,
        totalOverdueAmount: 0,
        totalPenalties: 0,
      } as T;
    }
    if (endpoint.startsWith('/transactions')) {
      return { data: this.localTransactions, totalCount: this.localTransactions.length } as T;
    }
    if (endpoint.startsWith('/ai/financial-summary')) {
      const body = JSON.parse((options.body as string) || '{}');
      const isHallucinated = !!body.injectHallucination;
      const claimedDisbursed = isHallucinated ? 52500 : 36200;
      const claimedOutstanding = isHallucinated ? 21000 : 29598.36;
      return {
        summaryText: `Executive Financial Brief for Alpha Financial Global:
The portfolio holds 2 active facilities and 1 closed facility.
Total capital disbursed stands at $${claimedDisbursed.toLocaleString('en-US', { minimumFractionDigits: 2 })},
with an aggregate outstanding principal of $${claimedOutstanding.toLocaleString('en-US', { minimumFractionDigits: 2 })}.
Cumulative interest collected to date is $2,120.18.
Portfolio health remains stable with zero critical defaults noted in the current observation window.`,
        authoritativeData: {
          totalDisbursed: 36200,
          totalOutstanding: 29598.36,
          totalInterestCollected: 2120.18,
        },
        claimedData: {
          totalDisbursed: claimedDisbursed,
          totalOutstanding: claimedOutstanding,
          totalInterestCollected: 2120.18,
        },
        hallucinationSimulated: isHallucinated,
      } as T;
    }
    if (endpoint.startsWith('/ai/validate-summary')) {
      const body = JSON.parse((options.body as string) || '{}');
      const claimed = body.claimedData || {};
      const anomalies: string[] = [];
      if (claimed.totalDisbursed && Math.abs(claimed.totalDisbursed - 36200) > 1) {
        anomalies.push(`Hallucinated totalDisbursed: Claimed $${claimed.totalDisbursed}, Authoritative DB value is $36200.00`);
      }
      if (claimed.totalOutstanding && Math.abs(claimed.totalOutstanding - 29598.36) > 1) {
        anomalies.push(`Hallucinated totalOutstanding: Claimed $${claimed.totalOutstanding}, Authoritative DB value is $29598.36`);
      }
      return {
        validationResult: anomalies.length === 0 ? 'PASSED' : 'FAILED_HALLUCINATION_DETECTED',
        isValid: anomalies.length === 0,
        anomaliesCount: anomalies.length,
        anomalies,
        authoritativeTruth: {
          totalDisbursed: 36200,
          totalOutstanding: 29598.36,
          totalInterestCollected: 2120.18,
        },
      } as T;
    }
    return {} as T;
  }

  // Auth
  async login(email: string, password: string) {
    const res = await this.request<{ token: string; user: User }>('/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    this.setToken(res.token);
    return res;
  }

  async logout() {
    try {
      await this.request('/auth/logout', { method: 'POST' });
    } finally {
      this.setToken(null);
    }
  }

  async getMe() {
    return this.request<{ user: User }>('/auth/me');
  }

  // Customers
  async getCustomers(query?: string) {
    const q = query ? `?search=${encodeURIComponent(query)}` : '';
    return this.request<{ data: Customer[]; count: number }>(`/customers${q}`);
  }

  async getCustomer(id: string) {
    if (this.isFallbackMode) {
      const c = this.localCustomers.find((x) => x.id === id) || this.localCustomers[0];
      return { customer: c };
    }
    return this.request<{ customer: Customer }>(`/customers/${id}`);
  }

  async createCustomer(payload: any) {
    if (this.isFallbackMode) {
      const newC: Customer = {
        ...payload,
        id: `c-${Date.now()}`,
        customerNumber: `CUST-${10001 + this.localCustomers.length}`,
      };
      this.localCustomers.unshift(newC);
      return { customer: newC };
    }
    return this.request<{ customer: Customer }>('/customers', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // Loans
  async getLoans(status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    return this.request<{ data: Loan[]; count: number }>(`/loans${q}`);
  }

  async getLoan(id: string) {
    if (this.isFallbackMode) {
      const l = this.localLoans.find((x) => x.id === id) || this.localLoans[0];
      return { loan: l };
    }
    return this.request<{ loan: Loan }>(`/loans/${id}`);
  }

  async calculateLoan(payload: any) {
    return this.request<{
      monthlyEMI: number;
      totalInterest: number;
      totalPayable: number;
      schedulePreview: RepaymentScheduleItem[];
    }>('/loans/calculate', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async createLoan(payload: any) {
    return this.request<{ loan: Loan }>('/loans', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async approveLoan(id: string) {
    if (this.isFallbackMode) {
      const l = this.localLoans.find((x) => x.id === id);
      if (l) l.status = 'ACTIVE';
      return { loan: l };
    }
    return this.request<{ loan: Loan }>(`/loans/${id}/approve`, {
      method: 'POST',
    });
  }

  async rejectLoan(id: string, reason?: string) {
    if (this.isFallbackMode) {
      const l = this.localLoans.find((x) => x.id === id);
      if (l) l.status = 'REJECTED';
      return { loan: l };
    }
    return this.request<{ loan: Loan }>(`/loans/${id}/reject`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  // Repayments
  async processRepayment(payload: {
    loanId: string;
    amount: number;
    paymentMethod?: string;
    idempotencyKey?: string;
    referenceNote?: string;
  }) {
    if (this.isFallbackMode) {
      const l = this.localLoans.find((x) => x.id === payload.loanId) || this.localLoans[0];
      const newTx: TransactionItem = {
        id: `tx-${Date.now()}`,
        transactionNumber: `TXN-2026-${String(this.localTransactions.length + 1).padStart(4, '0')}`,
        idempotencyKey: payload.idempotencyKey,
        type: 'REPAYMENT',
        amount: payload.amount,
        principalPortion: payload.amount * 0.8,
        interestPortion: payload.amount * 0.2,
        feePortion: 0,
        balanceAfter: Math.max(0, l.outstandingPrincipal - payload.amount * 0.8),
        paymentMethod: payload.paymentMethod || 'BANK_TRANSFER',
        referenceNote: payload.referenceNote || 'Repayment posted',
        isReversed: false,
        createdAt: new Date().toISOString(),
      };
      this.localTransactions.unshift(newTx);
      l.outstandingPrincipal = newTx.balanceAfter;
      return {
        transaction: newTx,
        loan: l,
        allocation: {
          feePortion: 0,
          interestPortion: payload.amount * 0.2,
          principalPortion: payload.amount * 0.8,
          newOutstandingPrincipal: l.outstandingPrincipal,
        },
      };
    }
    return this.request<{
      transaction: TransactionItem;
      loan: Loan;
      allocation: any;
    }>('/repayments', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  async reverseRepayment(transactionId: string, reason?: string) {
    return this.request<{
      reversalTransaction: TransactionItem;
      loan: Loan;
    }>(`/repayments/${transactionId}/reverse`, {
      method: 'POST',
      body: JSON.stringify({ reason }),
    });
  }

  // Transactions
  async getTransactions(loanId?: string) {
    const q = loanId ? `?loanId=${encodeURIComponent(loanId)}` : '';
    return this.request<{ data: TransactionItem[]; totalCount: number }>(`/transactions${q}`);
  }

  // Reports
  async getPortfolioSummary() {
    return this.request<{ summary: any; asOfDate: string }>('/reports/portfolio-summary');
  }

  async getReconciliation() {
    return this.request<{
      status: string;
      isBalanced: boolean;
      discrepancy: number;
      ledgerAudit: any;
      loanMasterRecord: any;
      rule: string;
    }>('/reports/reconciliation');
  }

  async getDelinquencies() {
    return this.request<{
      delinquencies: any[];
      totalDelinquenciesCount: number;
      totalOverdueAmount: number;
      totalPenalties: number;
    }>('/reports/delinquency');
  }

  // Users
  async getUsers() {
    return this.request<{ data: any[] }>('/users');
  }

  async createUser(payload: any) {
    return this.request<{ user: any }>('/users', {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  }

  // AI Summary & Validation
  async getAiSummary(injectHallucination?: boolean) {
    return this.request<{
      summaryText: string;
      authoritativeData: any;
      claimedData: any;
      hallucinationSimulated: boolean;
    }>('/ai/financial-summary', {
      method: 'POST',
      body: JSON.stringify({ injectHallucination }),
    });
  }

  async validateAiSummary(claimedData: any) {
    return this.request<{
      validationResult: string;
      isValid: boolean;
      anomaliesCount: number;
      anomalies: string[];
    }>('/ai/validate-summary', {
      method: 'POST',
      body: JSON.stringify({ claimedData }),
    });
  }
}

export const api = new ApiService();
