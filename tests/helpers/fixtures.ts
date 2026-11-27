import { test as base, Page } from '@playwright/test';
import { ApiClient } from './ApiClient.js';
import { IndependentFinancialOracle } from './IndependentFinancialOracle.js';
import { LoginPage } from './pages/LoginPage.js';
import { DashboardPage } from './pages/DashboardPage.js';
import { CustomersPage } from './pages/CustomersPage.js';
import { LoansPage } from './pages/LoansPage.js';
import { LoanDetailPage } from './pages/LoanDetailPage.js';
import { ReportsPage } from './pages/ReportsPage.js';

type TestFixtures = {
  apiClient: ApiClient;
  oracle: typeof IndependentFinancialOracle;
  loginPage: LoginPage;
  dashboardPage: DashboardPage;
  customersPage: CustomersPage;
  loansPage: LoansPage;
  loanDetailPage: LoanDetailPage;
  reportsPage: ReportsPage;
  adminPage: Page;
};

export const test = base.extend<TestFixtures>({
  apiClient: async ({ request }, use) => {
    const client = new ApiClient(request);
    await use(client);
  },

  oracle: async ({}, use) => {
    await use(IndependentFinancialOracle);
  },

  loginPage: async ({ page }, use) => {
    await use(new LoginPage(page));
  },

  dashboardPage: async ({ page }, use) => {
    await use(new DashboardPage(page));
  },

  customersPage: async ({ page }, use) => {
    await use(new CustomersPage(page));
  },

  loansPage: async ({ page }, use) => {
    await use(new LoansPage(page));
  },

  loanDetailPage: async ({ page }, use) => {
    await use(new LoanDetailPage(page));
  },

  reportsPage: async ({ page }, use) => {
    await use(new ReportsPage(page));
  },

  adminPage: async ({ page }, use) => {
    const login = new LoginPage(page);
    await login.goto();
    await login.loginAsAdmin();
    await use(page);
  },
});

export { expect } from '@playwright/test';
