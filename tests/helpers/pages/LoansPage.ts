import { Page, Locator, expect } from '@playwright/test';

export class LoansPage {
  readonly page: Page;
  readonly originateButton: Locator;
  readonly loansTable: Locator;
  readonly modal: Locator;
  readonly principalInput: Locator;
  readonly rateInput: Locator;
  readonly termInput: Locator;
  readonly previewEmiValue: Locator;

  constructor(page: Page) {
    this.page = page;
    this.originateButton = page.locator('button:has-text("+ Originate Loan")');
    this.loansTable = page.locator('.card-table table');
    this.modal = page.locator('.modal-card');
    this.principalInput = page.locator('.modal-card input[type="number"]').nth(0);
    this.rateInput = page.locator('.modal-card input[type="number"]').nth(1);
    this.termInput = page.locator('.modal-card input[type="number"]').nth(2);
    this.previewEmiValue = page.locator('.modal-card div:has-text("Monthly EMI") + div');
  }

  async openOriginationModal() {
    await this.originateButton.click();
    await expect(this.modal).toBeVisible();
  }

  async fillLoanTerms(principal: number, rate: number, term: number) {
    await this.principalInput.fill(principal.toString());
    await this.rateInput.fill(rate.toString());
    await this.termInput.fill(term.toString());
  }

  async submitOrigination() {
    await this.modal.locator('button[type="submit"]').click();
    await expect(this.modal).not.toBeVisible();
  }

  async viewLoanDetails(loanNumber: string) {
    const row = this.loansTable.locator(`tr:has-text("${loanNumber}")`);
    await row.locator('button:has-text("View Details")').click();
  }
}
