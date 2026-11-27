import { Page, Locator, expect } from '@playwright/test';

export class DashboardPage {
  readonly page: Page;
  readonly statsGrid: Locator;
  readonly totalDisbursedValue: Locator;
  readonly outstandingValue: Locator;
  readonly recentLoansTable: Locator;

  constructor(page: Page) {
    this.page = page;
    this.statsGrid = page.locator('.stats-grid');
    this.totalDisbursedValue = page.locator('.stat-card >> text=Total Disbursed').locator('..').locator('.stat-value');
    this.outstandingValue = page.locator('.stat-card >> text=Outstanding Principal').locator('..').locator('.stat-value');
    this.recentLoansTable = page.locator('.card-table');
  }

  async assertMetricsVisible() {
    await expect(this.statsGrid).toBeVisible();
    await expect(this.totalDisbursedValue).toBeVisible();
    await expect(this.outstandingValue).toBeVisible();
  }

  async viewFirstLoan() {
    await this.page.locator('button:has-text("View Facility")').first().click();
  }
}
