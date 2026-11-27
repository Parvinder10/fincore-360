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

class ApiService {
  private token: string | null = null;
  private defectScenario: string | null = null;

  constructor() {
    this.token = localStorage.getItem('fincore_token');
    this.defectScenario = localStorage.getItem('fincore_defect');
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

    const response = await fetch(`${API_BASE}${endpoint}`, {
      ...options,
      headers,
    });

    if (response.status === 401) {
      this.setToken(null);
      window.dispatchEvent(new Event('auth:unauthorized'));
    }

    const data = await response.json();
    if (!response.ok) {
      throw new Error(data.message || data.error || 'API Request failed');
    }

    return data as T;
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
    return this.request<{ customer: Customer }>(`/customers/${id}`);
  }

  async createCustomer(payload: any) {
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
    return this.request<{ loan: Loan }>(`/loans/${id}/approve`, {
      method: 'POST',
    });
  }

  async rejectLoan(id: string, reason?: string) {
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
