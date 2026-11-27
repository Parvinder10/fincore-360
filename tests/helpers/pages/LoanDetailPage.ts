import { Page, Locator, expect } from '@playwright/test';

export class LoanDetailPage {
  readonly page: Page;
  readonly facilityHeader: Locator;
  readonly statusBadge: Locator;
  readonly approveButton: Locator;
  readonly rejectButton: Locator;
  readonly repayButton: Locator;
  readonly amortizationTable: Locator;
  readonly repayModal: Locator;
  readonly repayAmountInput: Locator;
  readonly confirmRepayButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.facilityHeader = page.locator('h2:has-text("Facility")');
    this.statusBadge = page.locator('.stat-card .status-badge');
    this.approveButton = page.locator('button:has-text("Approve & Disburse")');
    this.rejectButton = page.locator('button:has-text("Reject Facility")');
    this.repayButton = page.locator('button:has-text("Process Repayment")');
    this.amortizationTable = page.locator('table').first();
    this.repayModal = page.locator('.modal-card');
    this.repayAmountInput = page.locator('.modal-card input[type="number"]');
    this.confirmRepayButton = page.locator('.modal-card button:has-text("Confirm & Post to Ledger")');
  }

  async approveFacility() {
    await this.approveButton.click();
    await expect(this.statusBadge).toContainText('ACTIVE');
  }

  async processPayment(amount: number) {
    await this.repayButton.click();
    await expect(this.repayModal).toBeVisible();
    await this.repayAmountInput.fill(amount.toString());
    await this.confirmRepayButton.click();
    await expect(this.repayModal).not.toBeVisible();
  }

  async assertAmortizationInstallmentCount(expectedCount: number) {
    const rows = this.amortizationTable.locator('tbody tr');
    await expect(rows).toHaveCount(expectedCount);
  }
}
