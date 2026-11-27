import { APIRequestContext, APIResponse } from '@playwright/test';

export class ApiClient {
  private request: APIRequestContext;
  private token: string | null = null;
  private defectScenario: string | null = null;

  constructor(request: APIRequestContext) {
    this.request = request;
  }

  public setToken(token: string | null) {
    this.token = token;
  }

  public setDefectScenario(defect: string | null) {
    this.defectScenario = defect;
  }

  private getHeaders(extraHeaders: Record<string, string> = {}) {
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      ...extraHeaders,
    };
    if (this.token) {
      headers['Authorization'] = `Bearer ${this.token}`;
    }
    if (this.defectScenario) {
      headers['X-Defect-Scenario'] = this.defectScenario;
    }
    return headers;
  }

  async requestInternal(method: string, url: string, data?: any) {
    const response = await this.request.fetch(url, {
      method,
      data,
      headers: this.getHeaders(),
    });
    let body: any = null;
    try {
      body = await response.json();
    } catch {}
    return { response, body };
  }

  // Auth
  async login(email: string, password: string): Promise<{ response: APIResponse; body: any }> {
    const response = await this.request.post('http://localhost:4000/api/auth/login', {
      data: { email, password },
      headers: this.getHeaders(),
    });
    const body = await response.json();
    if (response.ok() && body.token) {
      this.setToken(body.token);
    }
    return { response, body };
  }

  // Customers
  async getCustomers(query?: string) {
    const q = query ? `?search=${encodeURIComponent(query)}` : '';
    const response = await this.request.get(`http://localhost:4000/api/customers${q}`, {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async getCustomer(id: string) {
    const response = await this.request.get(`http://localhost:4000/api/customers/${id}`, {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async createCustomer(data: any) {
    const response = await this.request.post('http://localhost:4000/api/customers', {
      data,
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  // Loans
  async calculateLoan(data: any) {
    const response = await this.request.post('http://localhost:4000/api/loans/calculate', {
      data,
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async createLoan(data: any) {
    const response = await this.request.post('http://localhost:4000/api/loans', {
      data,
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async getLoans(status?: string) {
    const q = status ? `?status=${encodeURIComponent(status)}` : '';
    const response = await this.request.get(`http://localhost:4000/api/loans${q}`, {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async getLoan(id: string) {
    const response = await this.request.get(`http://localhost:4000/api/loans/${id}`, {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async approveLoan(id: string) {
    const response = await this.request.post(`http://localhost:4000/api/loans/${id}/approve`, {
      data: {},
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async rejectLoan(id: string, reason?: string) {
    const response = await this.request.post(`http://localhost:4000/api/loans/${id}/reject`, {
      data: { reason },
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  // Repayments
  async processRepayment(data: any) {
    const response = await this.request.post('http://localhost:4000/api/repayments', {
      data,
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async reverseRepayment(transactionId: string, reason?: string) {
    const response = await this.request.post(`http://localhost:4000/api/repayments/${transactionId}/reverse`, {
      data: { reason },
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  // Reports
  async getPortfolioSummary() {
    const response = await this.request.get('http://localhost:4000/api/reports/portfolio-summary', {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async getReconciliation() {
    const response = await this.request.get('http://localhost:4000/api/reports/reconciliation', {
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  // AI Summary & Validation
  async getAiSummary(injectHallucination?: boolean) {
    const response = await this.request.post('http://localhost:4000/api/ai/financial-summary', {
      data: { injectHallucination },
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }

  async validateAiSummary(claimedData: any) {
    const response = await this.request.post('http://localhost:4000/api/ai/validate-summary', {
      data: { claimedData },
      headers: this.getHeaders(),
    });
    return { response, body: await response.json() };
  }
}
