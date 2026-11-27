import { test, expect } from '../helpers/fixtures.js';

test.describe('End-to-End User Journeys (Playwright POM)', () => {
  test('UI-001: Admin login and dashboard metrics verification', async ({
    loginPage,
    dashboardPage,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.loginAsAdmin();

    // Verify Dashboard KPIs
    await dashboardPage.assertMetricsVisible();
    await expect(page.locator('text=Portfolio Overview & KPI Analytics')).toBeVisible();
  });

  test('UI-002: Customer registration workflow', async ({
    loginPage,
    customersPage,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.loginAsAdmin();

    // Navigate to customers tab
    await page.locator('.nav-item:has-text("Customers")').click();

    const uniqueId = Math.floor(Math.random() * 10000);
    const testCustomer = {
      firstName: `Elena${uniqueId}`,
      lastName: `Petrova${uniqueId}`,
      email: `elena.${uniqueId}@fintech.test`,
      phone: `+1-555-019-${uniqueId}`,
      creditScore: 780,
      annualIncome: 110000,
    };

    await customersPage.createCustomer(testCustomer);
    await customersPage.assertCustomerPresent(`Elena${uniqueId}`);
  });

  test('UI-003: Loan origination with live calculation engine preview', async ({
    loginPage,
    loansPage,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.loginAsAdmin();

    // Navigate to Loan Portfolio
    await page.locator('.nav-item:has-text("Loan Portfolio")').click();

    await loansPage.openOriginationModal();
    await loansPage.fillLoanTerms(12000, 10.0, 12);

    // Verify live calculation preview appears in the modal
    await expect(page.locator('.modal-card')).toContainText('Calculation Engine Output Preview');
    await expect(page.locator('.modal-card')).toContainText('Monthly EMI');
    await expect(page.locator('.modal-card')).toContainText('Total Interest');

    await loansPage.submitOrigination();
    await expect(page.locator('table')).toContainText('$12,000');
  });

  test('UI-004: Loan detail inspection, approval & repayment', async ({
    loginPage,
    dashboardPage,
    loanDetailPage,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.loginAsAdmin();

    // View first facility from dashboard
    await dashboardPage.viewFirstLoan();
    await expect(loanDetailPage.facilityHeader).toBeVisible();

    // Verify amortization table displays 12 installments
    await loanDetailPage.assertAmortizationInstallmentCount(12);

    // If active, process a repayment
    if (await loanDetailPage.repayButton.isVisible()) {
      await loanDetailPage.processPayment(500.0);
      await expect(page.locator('text=Facility Transaction Audit Ledger')).toBeVisible();
    }
  });

  test('UI-005: Reports page reconciliation verification', async ({
    loginPage,
    reportsPage,
    page,
  }) => {
    await loginPage.goto();
    await loginPage.loginAsAdmin();

    // Navigate to Reports
    await page.locator('.nav-item:has-text("Reports & Reconciliation")').click();
    await reportsPage.assertLedgerBalanced();
  });
});
