import { Page, Locator, expect } from '@playwright/test';

export class LoginPage {
  readonly page: Page;
  readonly emailInput: Locator;
  readonly passwordInput: Locator;
  readonly submitButton: Locator;
  readonly errorMessage: Locator;
  readonly adminQuickButton: Locator;
  readonly officerQuickButton: Locator;

  constructor(page: Page) {
    this.page = page;
    this.emailInput = page.locator('input[type="email"]');
    this.passwordInput = page.locator('input[type="password"]');
    this.submitButton = page.getByTestId('login-submit');
    this.errorMessage = page.locator('div[style*="rgba(239, 68, 68"]');
    this.adminQuickButton = page.getByTestId('quick-admin');
    this.officerQuickButton = page.getByTestId('quick-officer');
  }

  async goto() {
    await this.page.goto('/');
  }

  async login(email: string, pass: string) {
    await this.emailInput.fill(email);
    await this.passwordInput.fill(pass);
    await this.submitButton.click();
  }

  async loginAsAdmin() {
    await this.adminQuickButton.click();
    await this.submitButton.click();
    await expect(this.page.locator('.sidebar')).toBeVisible();
  }

  async assertErrorMessage(expectedText: string) {
    await expect(this.errorMessage).toBeVisible();
    await expect(this.errorMessage).toContainText(expectedText);
  }
}
