// spec: specs/visual-explorer-tabmap.md
// seed: tests/seed.spec.ts

import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';

const jobName = 'penny-juice-desktop-visual-20261123-023533';
const shopPageUrl = 'https://penny-juice.com/shop';
const homePageUrl = 'https://penny-juice.com';
const shopPageTitle = 'Penny Juice - Shop Organic Juices';
const homePageTitle = 'Penny Juice - Organic, Plant-Based, and Natural Juices Website';

let pageErrors: string[] = [];
let consoleErrors: string[] = [];

async function loginToHub(page: Page) {
  const baseUrl = new URL(process.env.BASE_URL!);
  await page.goto(`${baseUrl.origin}/login.html`);
  await page.locator('#email').fill(process.env.E2E_EMAIL!);
  await page.locator('#password').fill(process.env.E2E_PASSWORD!);

  const jobsResponsePromise = page.waitForResponse(
    (response) => response.url().includes('/api/user-jobs/') && response.request().method() === 'GET'
  );
  await page.locator('#submitBtn').click();
  await jobsResponsePromise;
  await expect(page.getByRole('heading', { name: 'Accessibility Analyzer Hub' })).toBeVisible();
}

async function expectPageContent(page: Page, viewLabel: string, title: string, url: string) {
  await expect(page.locator('#detailTitle')).toHaveText(`${viewLabel}: ${title}`);
  await expect(page.locator('#detailMeta')).toHaveText(url);

  const image = page.locator('#previewImage');
  await expect(image).toBeVisible();
  await expect.poll(
    () => image.evaluate((element) => (element as HTMLImageElement).naturalWidth),
    { timeout: 20000 }
  ).toBeGreaterThan(0);
  await expect(image).toHaveAttribute('alt', `${viewLabel} for ${title}`);
  await expect(page.locator('#previewArea .error-box')).toHaveCount(0);
  await expect(page.locator('#previewArea .preview-empty')).toHaveCount(0);
}

test.describe('Visual Explorer tab panels', () => {
  test.beforeEach(async ({ page }) => {
    pageErrors = [];
    consoleErrors = [];

    await loginToHub(page);
    page.on('pageerror', (error) => pageErrors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') consoleErrors.push(message.text());
    });

    const auditRow = page.locator('#jobsTableBody tr').filter({ hasText: jobName });
    await expect(auditRow).toBeVisible();
    await Promise.all([
      page.waitForURL(/\/virtual_screenreader\.html$/),
      auditRow.getByRole('link', { name: 'Visual Explorer' }).click(),
    ]);
    await expect(page.getByRole('heading', { name: 'Virtual Screenreader Output' })).toBeVisible();

    await Promise.all([
      page.waitForURL(/\/tab_map\.html$/),
      page.getByRole('link', { name: 'Tab Map', exact: true }).click(),
    ]);
    await expect(page.getByRole('heading', { name: 'Visual Explorer' })).toBeVisible();
    await expect(page.locator('.page-item')).toHaveCount(6);
  });

  test.afterEach(() => {
    expect(pageErrors).toEqual([]);
    expect(consoleErrors).toEqual([]);
  });

  test('Verify Tab Map content for two pages', async ({ page }) => {
    // 1-2. Select Tab Map and verify it is active.
    const tabMapButton = page.getByRole('button', { name: 'Tab Map', exact: true });
    await tabMapButton.click();
    await expect(tabMapButton).toHaveAttribute('aria-pressed', 'true');

    // 3-7. Select the Shop page and verify its Tab Map content and error state.
    const shopPage = page.locator('.page-item').filter({
      has: page.getByText(shopPageUrl, { exact: true }),
    });
    await expect(shopPage).toHaveCount(1);
    await shopPage.click();
    await expectPageContent(page, 'Tab map', shopPageTitle, shopPageUrl);

    // 8-10. Select the Home page and verify its Tab Map content and error state.
    const homePage = page.locator('.page-item').filter({
      has: page.getByText(homePageUrl, { exact: true }),
    });
    await expect(homePage).toHaveCount(1);
    await homePage.click();
    await expectPageContent(page, 'Tab map', homePageTitle, homePageUrl);
  });

  test('Verify Preview content for two pages', async ({ page }) => {
    // 1-2. Select Preview and verify it is active.
    const previewButton = page.getByRole('button', { name: 'Preview', exact: true });
    await previewButton.click();
    await expect(previewButton).toHaveAttribute('aria-pressed', 'true');

    // 3-7. Select the Shop page and verify its Preview content and error state.
    const shopPage = page.locator('.page-item').filter({
      has: page.getByText(shopPageUrl, { exact: true }),
    });
    await expect(shopPage).toHaveCount(1);
    await shopPage.click();
    await expectPageContent(page, 'Visual preview', shopPageTitle, shopPageUrl);

    // 8-10. Select the Home page and verify its Preview content and error state.
    const homePage = page.locator('.page-item').filter({
      has: page.getByText(homePageUrl, { exact: true }),
    });
    await expect(homePage).toHaveCount(1);
    await homePage.click();
    await expectPageContent(page, 'Visual preview', homePageTitle, homePageUrl);
  });
});
