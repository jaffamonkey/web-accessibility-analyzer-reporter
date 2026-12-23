// spec: specs/visual-explorer-contrast.md
// seed: tests/seed.spec.ts

import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';

const jobName = 'penny-juice-desktop-visual-20261123-023533';
const homePageUrl = 'https://penny-juice.com';
const homePageTitle = 'Penny Juice - Organic, Plant-Based, and Natural Juices Website';
const shopPageUrl = 'https://penny-juice.com/shop';
const shopPageTitle = 'Penny Juice - Shop Organic Juices';

type ErrorCapture = {
  pageErrors: string[];
  consoleErrors: string[];
  failedReportResponses: string[];
};

async function loginToContrastReport(page: Page): Promise<ErrorCapture> {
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

  const errors: ErrorCapture = {
    pageErrors: [],
    consoleErrors: [],
    failedReportResponses: [],
  };
  page.on('pageerror', (error) => errors.pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('contrast-checker/')) {
      errors.failedReportResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  const auditRow = page.locator('#jobsTableBody tr').filter({ hasText: jobName });
  await expect(auditRow).toBeVisible();
  await Promise.all([
    page.waitForURL(/\/virtual_screenreader\.html$/),
    auditRow.getByRole('link', { name: 'Visual Explorer' }).click(),
  ]);
  await expect(page.getByRole('heading', { name: 'Virtual Screenreader Output' })).toBeVisible();

  await Promise.all([
    page.waitForURL(/\/contrast_report\.html$/),
    page.locator('#contrastReportLink').click(),
  ]);
  await expect(page.getByRole('heading', { name: 'Color Contrast Report' })).toBeVisible();
  await expect(page.locator('#pageList .page-item')).toHaveCount(6);
  return errors;
}

function pageEntry(page: Page, url: string) {
  return page.locator('#pageList .page-item').filter({
    has: page.getByText(url, { exact: true }),
  });
}

async function selectReportPage(page: Page, url: string, title: string) {
  const entry = pageEntry(page, url);
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(page.locator('#detailTitle')).toHaveText(title);
  await expect(page.locator('#pageTitle')).toHaveText(title);
  await expect(page.locator('#pageUrl')).toHaveText(url);
}

async function expectNoReportLoadErrors(page: Page, errors: ErrorCapture) {
  await expect(
    page.locator('#results .empty-state').filter({
      hasText: /Failed to load contrast report|Failed to load data/,
    })
  ).toHaveCount(0);
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedReportResponses).toEqual([]);

  const thumbnails = page.locator('#results .result-card img');
  await expect.poll(async () => thumbnails.evaluateAll((images) =>
    images.every((image) => {
      const thumbnail = image as HTMLImageElement;
      return thumbnail.complete && thumbnail.naturalWidth > 0;
    })
  )).toBe(true);
}

test.describe('Color Contrast Report', () => {
  test('Verify contrast summary and result cards for two pages', async ({ page }) => {
    const errors = await loginToContrastReport(page);

    // 1. Verify the Contrast Report navigation item is marked as current.
    await expect(page.locator('#contrastReportLink')).toHaveAttribute('aria-current', 'page');

    // 2-3. Wait for the six Pages entries and select the homepage.
    await expect(page.locator('#pageList .page-item')).toHaveCount(6);
    await selectReportPage(page, homePageUrl, homePageTitle);

    // 4-5. Verify the homepage metadata and populated summary metrics.
    await expect(page.locator('#totalPairs')).toHaveText('27');
    await expect(page.locator('#visibleFailures')).toHaveText('16');
    await expect(page.locator('#hiddenFailures')).toHaveText('11');
    await expect(page.locator('#worstRatio')).toHaveText('1.40');

    // 6. Verify homepage result cards contain contrast details without an error state.
    const homeCards = page.locator('#results .result-card');
    await expect(homeCards.first()).toBeVisible();
    expect(await homeCards.count()).toBeGreaterThan(0);
    await expect(homeCards.first().locator('.detail-item').filter({ hasText: 'Contrast:' })).toBeVisible();
    await expect(homeCards.first().locator('.swatches')).toBeVisible();
    await expect(homeCards.first().locator('.code-block').filter({ hasText: 'Selector:' })).toBeVisible();
    await expect(page.locator('#results .empty-state')).toHaveCount(0);
    await expectNoReportLoadErrors(page, errors);

    // 7-8. Select Shop and verify its metadata, result cards, and error state.
    await selectReportPage(page, shopPageUrl, shopPageTitle);
    await expect(page.locator('#results .result-card').first()).toBeVisible();
    await expect(page.locator('#results .empty-state')).toHaveCount(0);
    await expectNoReportLoadErrors(page, errors);
  });

  test('Verify search, filter, and sort controls', async ({ page }) => {
    const errors = await loginToContrastReport(page);

    // 1. Select the homepage and record its initial result card count.
    await selectReportPage(page, homePageUrl, homePageTitle);
    const resultCards = page.locator('#results .result-card');
    const initialCardCount = await resultCards.count();
    expect(initialCardCount).toBeGreaterThan(0);

    // 2-3. Search for Instagram and verify matching cards are displayed.
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('Instagram');
    const instagramCards = page.locator('#results .result-card');
    await expect(instagramCards.first()).toBeVisible();
    await expect(instagramCards).not.toHaveCount(initialCardCount);
    await expect(instagramCards.first().locator('.result-text')).toContainText('Instagram');

    // 4. Clear the search and verify the full default result list returns.
    await searchInput.fill('');
    await expect(resultCards).toHaveCount(initialCardCount);

    // 5. Include hidden items and disable visible-only filtering.
    const showHidden = page.locator('#showHidden');
    const visibleOnly = page.locator('#visibleOnly');
    await showHidden.check();
    await visibleOnly.uncheck();
    await expect(showHidden).toBeChecked();
    await expect(visibleOnly).not.toBeChecked();
    await expect(resultCards).toHaveCount(27);
    expect(await resultCards.count()).toBeGreaterThan(initialCardCount);

    // 6. Sort by text and verify the filtered result cards remain populated.
    await page.locator('#sortSelect').selectOption('text');
    await expect(page.locator('#sortSelect')).toHaveValue('text');
    await expect(resultCards.first()).toBeVisible();
    await expect(page.locator('#results .empty-state')).toHaveCount(0);

    // 7. Search for a non-matching term and verify the no-results message.
    await searchInput.fill('zzznomatch999');
    await expect(page.locator('#results .empty-state')).toHaveText('No results match the current filters.');
    await expect(page.locator('#results .result-card')).toHaveCount(0);
    await expectNoReportLoadErrors(page, errors);
  });
});
