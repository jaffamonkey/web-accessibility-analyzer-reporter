// spec: specs/visual-explorer-cvd.md
// seed: tests/seed.spec.ts

import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';

const jobName = 'penny-juice-desktop-visual-20261123-023533';
const homePageUrl = 'https://penny-juice.com';
const homePageTitle = 'Penny Juice - Organic, Plant-Based, and Natural Juices Website';
const shopPageUrl = 'https://penny-juice.com/shop';
const shopPageTitle = 'Penny Juice - Shop Organic Juices';
const simulationHeadings = [
  'Protanopia (Red-Blind)',
  'Deuteranopia (Green-Blind)',
  'Tritanopia (Blue-Blind)',
  'Achromatopsia (Grayscale)',
];

type ErrorCapture = {
  pageErrors: string[];
  consoleErrors: string[];
  failedImageResponses: string[];
};

async function loginToCvdReport(page: Page): Promise<ErrorCapture> {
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
    failedImageResponses: [],
  };
  page.on('pageerror', (error) => errors.pageErrors.push(error.message));
  page.on('console', (message) => {
    if (message.type() === 'error') errors.consoleErrors.push(message.text());
  });
  page.on('response', (response) => {
    if (response.status() >= 400 && response.url().includes('colorblind-checker/')) {
      errors.failedImageResponses.push(`${response.status()} ${response.url()}`);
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
    page.waitForURL(/\/colorblind_report\.html$/),
    page.locator('#colorblindReportLink').click(),
  ]);
  await expect(page.getByRole('heading', { name: 'Color Vision Deficiency (CVD) Report' })).toBeVisible();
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

async function expectSimulationImages(page: Page) {
  const cards = page.locator('#results .image-card');
  await expect(cards).toHaveCount(4);
  await expect(cards.locator('.image-header')).toHaveText(simulationHeadings);

  const images = cards.locator('.image-wrapper img');
  await expect(images).toHaveCount(4);
  await expect.poll(async () => images.evaluateAll((elements) =>
    elements.every((element) => {
      const image = element as HTMLImageElement;
      return image.complete && image.naturalWidth > 0;
    })
  ), { timeout: 30000 }).toBe(true);
  await expect(page.locator('#results .empty-state')).toHaveCount(0);

  return images.evaluateAll((elements) => elements.map((element) => element.getAttribute('src')));
}

function expectNoErrors(errors: ErrorCapture) {
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedImageResponses).toEqual([]);
}

test.describe('Color Vision Deficiency Report', () => {
  test('Verify all four CVD simulation panels for the homepage', async ({ page }) => {
    const errors = await loginToCvdReport(page);

    // 1. Verify the CVD Report navigation item is marked as current.
    await expect(page.locator('#colorblindReportLink')).toHaveAttribute('aria-current', 'page');

    // 2-3. Wait for the six Pages entries and select the homepage.
    await expect(page.locator('#pageList .page-item')).toHaveCount(6);
    await selectReportPage(page, homePageUrl, homePageTitle);

    // 4-5. Verify the metadata and four simulation panels.
    await expect(page.locator('#detailTitle')).toHaveText(homePageTitle);
    await expect(page.locator('#pageTitle')).toHaveText(homePageTitle);
    await expect(page.locator('#pageUrl')).toHaveText(homePageUrl);
    await expectSimulationImages(page);

    // 6-7. Verify every simulation image loaded and no report errors occurred.
    expectNoErrors(errors);
  });

  test('Verify switching pages updates metadata and simulation images', async ({ page }) => {
    const errors = await loginToCvdReport(page);

    // 1. Select the homepage and capture the four simulation image sources.
    await selectReportPage(page, homePageUrl, homePageTitle);
    const homepageImageSources = await expectSimulationImages(page);

    // 2-3. Select Shop and verify its metadata is updated.
    await selectReportPage(page, shopPageUrl, shopPageTitle);

    // 4-5. Verify all simulation panels render images different from the homepage.
    const shopImageSources = await expectSimulationImages(page);
    expect(shopImageSources).toHaveLength(4);
    expect(new Set(shopImageSources).size).toBe(4);
    for (const [index, source] of shopImageSources.entries()) {
      expect(source).toBeTruthy();
      expect(source).not.toBe(homepageImageSources[index]);
    }

    // 6. Verify no empty-state, browser, console, or image-response errors occurred.
    expectNoErrors(errors);
  });
});
