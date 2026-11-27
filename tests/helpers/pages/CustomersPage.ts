import { Page, Locator, expect } from '@playwright/test';

export class CustomersPage {
  readonly page: Page;
  readonly searchInput: Locator;
  readonly registerButton: Locator;
  readonly customerTable: Locator;
  readonly modal: Locator;

  constructor(page: Page) {
    this.page = page;
    this.searchInput = page.locator('input[placeholder*="Search customers"]');
    this.registerButton = page.locator('button:has-text("+ Register Customer")');
    this.customerTable = page.locator('.card-table table');
    this.modal = page.locator('.modal-card');
  }

  async searchCustomer(query: string) {
    await this.searchInput.fill(query);
  }

  async createCustomer(data: {
    firstName: string;
    lastName: string;
    email: string;
    phone: string;
    creditScore: number;
    annualIncome: number;
  }) {
    await this.registerButton.click();
    await expect(this.modal).toBeVisible();

    await this.modal.locator('input').nth(0).fill(data.firstName);
    await this.modal.locator('input').nth(1).fill(data.lastName);
    await this.modal.locator('input[type="email"]').fill(data.email);
    await this.modal.locator('input').nth(3).fill(data.phone);
    await this.modal.locator('input[type="number"]').nth(0).fill(data.creditScore.toString());
    await this.modal.locator('input[type="number"]').nth(1).fill(data.annualIncome.toString());

    await this.modal.locator('button[type="submit"]').click();
    await expect(this.modal).not.toBeVisible();
  }

  async assertCustomerPresent(name: string) {
    await expect(this.customerTable).toContainText(name);
  }
}
