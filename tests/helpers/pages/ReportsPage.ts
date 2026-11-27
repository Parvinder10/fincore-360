import { Page, Locator, expect } from '@playwright/test';

export class ReportsPage {
  readonly page: Page;
  readonly reconciliationStatus: Locator;
  readonly reconciliationVariance: Locator;
  readonly delinquencyTable: Locator;

  constructor(page: Page) {
    this.page = page;
    this.reconciliationStatus = page.locator('span:has-text("BALANCED"), span:has-text("DISCREPANCY_DETECTED")');
    this.reconciliationVariance = page.locator('div:has-text("Reconciliation Variance") + div');
    this.delinquencyTable = page.locator('.card-table table');
  }

  async assertLedgerBalanced() {
    await expect(this.reconciliationStatus).toContainText('BALANCED');
  }
}
