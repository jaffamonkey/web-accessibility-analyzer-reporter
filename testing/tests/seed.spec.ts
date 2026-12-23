import { test, expect } from '@playwright/test';
import 'dotenv/config'

test('seed: log in to staging hub', async ({ page }) => {
  const baseUrl = new URL(process.env.BASE_URL!);
  await page.goto(`${baseUrl.origin}/login.html`);
  await page.locator('#email').fill(process.env.E2E_EMAIL!);
  await page.locator('#password').fill(process.env.E2E_PASSWORD!);

  const jobsResponsePromise = page.waitForResponse(
    (response) => response.url().includes('/api/user-jobs/') && response.request().method() === 'GET'
  );
  await page.locator('#submitBtn').click();
  await jobsResponsePromise;

  await expect(
    page.getByRole('heading', { name: 'Accessibility Analyzer Hub' })
  ).toBeVisible();

  const topNavigation = await page.locator('#topLinks a').evaluateAll((links) =>
    links
      .filter((link) => (link as HTMLElement).offsetParent !== null)
      .map((link) => ({
        label: (link.textContent || '').trim(),
        href: (link as HTMLAnchorElement).href,
      }))
  );

  const launchSections = await page.locator('#adminPanel').evaluate((panel) => ({
    jobTypes: Array.from(panel.querySelectorAll<HTMLInputElement>('input[name="job_type"]')).map((input) => input.value),
    engines: Array.from(panel.querySelectorAll<HTMLInputElement>('input[name="tools"]')).map((input) => input.value),
    hasAuthenticationFields: Boolean(panel.querySelector('#login_entry_url')),
  }));

  await expect(page.locator('#jobsTableBody')).not.toContainText('Loading recent audits...', { timeout: 15000 });
  const auditRows = page.locator('#jobsTableBody tr');
  const auditRowCount = await auditRows.count();
  const auditRowSummaries = await auditRows.allTextContents().then((items) =>
    items.map((item) => item.replace(/\s+/g, ' ').trim())
  );
  const dashboardLink = page.getByRole('link', { name: 'View Dashboard' }).first();

  let dashboardSections: { heading: string; metricTitles: string[]; chartTitles: string[]; fixGroupingOptions: string[] } | null = null;

  if (await dashboardLink.count()) {
    await Promise.all([
      page.waitForURL(/\/jobs\/[^/]+\/dashboard/),
      dashboardLink.click(),
    ]);

    await expect(page.getByRole('heading', { name: 'Systemic Accessibility Analyzer', level: 1 })).toBeVisible();

    dashboardSections = {
      heading: (await page.locator('h1').first().textContent())?.trim() || '',
      metricTitles: await page.locator('.metric-title').allTextContents().then((items) => items.map((item) => item.trim()).filter(Boolean)),
      chartTitles: await page.locator('.panel h3').allTextContents().then((items) => items.map((item) => item.trim()).filter(Boolean)),
      fixGroupingOptions: await page.locator('#fixGroupBy option').allTextContents().then((items) => items.map((item) => item.trim()).filter(Boolean)),
    };

    await page.screenshot({ path: 'test-results/hub-dashboard.png', fullPage: true });
  }

  console.log(JSON.stringify({
    topNavigation,
    launchSections,
    auditRowCount,
    auditRowSummaries,
    dashboardSections,
  }, null, 2));
});
