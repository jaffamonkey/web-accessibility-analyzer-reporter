// spec: specs/visual-explorer-screenreader.md
// seed: tests/seed.spec.ts

import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';

const jobName = 'penny-juice-desktop-visual-20261123-023533';
const homePageUrl = 'https://penny-juice.com';
const homePageTitle = 'Penny Juice - Organic, Plant-Based, and Natural Juices Website';
const shopPageUrl = 'https://penny-juice.com/shop';
const shopPageTitle = 'Penny Juice - Shop Organic Juices';
const blogPageUrl = 'https://penny-juice.com/blog';

type ErrorCapture = {
  pageErrors: string[];
  consoleErrors: string[];
  failedJsonResponses: string[];
};

async function loginToScreenreader(page: Page): Promise<ErrorCapture> {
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
    failedJsonResponses: [],
  };
  page.on('pageerror', (error) => errors.pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('/virtual-screenreader/')) {
      errors.failedJsonResponses.push(`${response.status()} ${response.url()}`);
    }
  });

  const auditRow = page.locator('#jobsTableBody tr').filter({ hasText: jobName });
  await expect(auditRow).toBeVisible();
  await Promise.all([
    page.waitForURL(/\/virtual_screenreader\.html$/),
    auditRow.getByRole('link', { name: 'Visual Explorer' }).click(),
  ]);
  await expect(page.getByRole('heading', { name: 'Virtual Screenreader Output' })).toBeVisible();
  await expect(page.locator('#pageList .page-item')).toHaveCount(6);
  return errors;
}

function pageEntry(page: Page, url: string) {
  return page.locator('#pageList .page-item').filter({
    has: page.getByText(url, { exact: true }),
  });
}

async function selectTranscriptPage(page: Page, url: string, title: string) {
  const entry = pageEntry(page, url);
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(page.locator('#detailTitle')).toHaveText(title);
  await expect(page.locator('#detailMeta')).toHaveText(url);
  await expect(page.locator('#transcript')).not.toHaveText(
    /^(Could not load virtual screenreader output|Could not determine job ID|Failed to load)/
  );
}

function expectNoErrors(errors: ErrorCapture) {
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedJsonResponses).toEqual([]);
}

test.describe('Virtual Screenreader Output', () => {
  test('Verify screenreader transcript for two pages', async ({ page }) => {
    const errors = await loginToScreenreader(page);

    // 1. Verify the Virtual Screenreader navigation link is marked as current.
    await expect(page.locator('#virtualScreenreaderLink')).toHaveAttribute('aria-current', 'page');

    // 2-3. Wait for the six Pages entries and select the homepage.
    await expect(page.locator('#pageList .page-item')).toHaveCount(6);
    await selectTranscriptPage(page, homePageUrl, homePageTitle);

    // 4-6. Verify the homepage transcript has non-empty linearized accessibility output.
    const transcript = page.locator('#transcript');
    await expect(transcript).not.toBeEmpty();
    await expect(transcript).toContainText(/(?:link,|list)/i);
    const homepageTranscript = await transcript.innerText();

    // 7-9. Select Shop and verify its metadata and distinct transcript.
    await selectTranscriptPage(page, shopPageUrl, shopPageTitle);
    await expect(transcript).not.toBeEmpty();
    await expect(transcript).not.toHaveText(homepageTranscript);
    expectNoErrors(errors);
  });

  test('Verify sidebar page filtering and empty state', async ({ page }) => {
    const errors = await loginToScreenreader(page);

    // 1-2. Filter the Pages list to the blog entry.
    const searchInput = page.locator('#searchInput');
    await searchInput.fill('blog');
    const filteredPages = page.locator('#pageList .page-item');
    await expect(filteredPages).toHaveCount(1);
    await expect(pageEntry(page, blogPageUrl)).toHaveCount(1);

    // 3-4. Search for a missing page and verify the empty state.
    await searchInput.fill('no-such-page-xyz');
    await expect(page.locator('#pageList .empty')).toHaveText('No matching pages');
    await expect(filteredPages).toHaveCount(0);

    // 5. Clear the filter and verify all six pages return.
    await searchInput.fill('');
    await expect(filteredPages).toHaveCount(6);

    // 6. Verify Copy transcript is visible and enabled.
    await expect(page.locator('#copyBtn')).toBeVisible();
    await expect(page.locator('#copyBtn')).toBeEnabled();
    await expect(page.locator('#transcript')).not.toHaveText(
      /^(Could not load virtual screenreader output|Could not determine job ID|Failed to load)/
    );
    expectNoErrors(errors);
  });
});
