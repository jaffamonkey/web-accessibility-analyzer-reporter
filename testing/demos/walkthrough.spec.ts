import { test, expect, Page } from '@playwright/test';

// Enables video just for the tests in this specific file
test.use({ viewport: { width: 1920, height: 1080 }, video: { mode: 'on', size: { width: 1920, height: 1080 } } });

test('Systemic Accessibility Analyzer - Dashboard Demo Journey', async ({ page, context }) => {
  test.setTimeout(300000); // Extends this specific test to 60 seconds

  // 1. Login Page
  await page.goto('https://accessibilityreview.co.uk/login.html');
  await page.locator('#email').fill(process.env.E2E_EMAIL!);
  await page.locator('#password').fill(process.env.E2E_PASSWORD!);
  await page.locator('#submitBtn').click();

  await expect(
    page.getByRole('heading', { name: 'Accessibility Analyzer Hub' })
  ).toBeVisible();

  // 2. Hub Page - Fill Job Form
  await page.locator('#target_urls').fill('https://automationexercise.com\nhttps://automationexercise.com/contact_us\nhttps://automationexercise.com/view_cart\nhttps://automationexercise.com/test_cases\nhttps://automationexercise.com/product_details/1');
  await page.locator('#job_name').fill('Demo Code Check Run');
  await page.locator('#device_type').selectOption('mobile');

  const engineCheckboxes = page.locator('#engine-selection-section input[name="tools"]');

  for (const checkbox of await engineCheckboxes.all()) {
    await checkbox.check();
    await page.waitForTimeout(1000);
  }

  await page.locator('summary', { hasText: 'Show authentication fields (Optional)' }).click();

  await page.locator('#login_entry_url').fill('https://automationexercise.com/login');
  await page.locator('#username').fill('plittlebury99@gmail.com');
  await page.locator('#password').fill('Sunshine37');


  await page.locator('#submit_job').click();


  // 3. Open existing job Dashboard

  async function clickFirstThreeSidebarEntries(page: Page) {
    const pageEntries = page.locator('#pageList .page-item');
    await pageEntries.first().waitFor({ state: 'visible' });
    const entryCount = await pageEntries.count();
    const maxClicks = Math.min(3, entryCount);
    for (let i = 0; i < maxClicks; i++) {
      await pageEntries.nth(i).click();
      await page.waitForTimeout(2000);
    }
  }
  const jobRow = page.locator('#jobsTableBody tr', { hasText: 'goulartnogueira-code-check-mobile-20261113-154704' });

  await jobRow.getByRole('button', { name: /View Dashboard/i })
    .or(jobRow.getByRole('link', { name: /View Dashboard/i }))
    .click();

  await expect(page.locator('h1', { hasText: 'Systemic Accessibility Analyzer' })).toBeVisible();

  const groupBySelect = page.locator('#fixGroupBy');
  const filterOptions = ['rule', 'component', 'pattern', 'wcag', 'page', 'severity', 'source', 'owner'];

  for (const option of filterOptions) {
    await groupBySelect.selectOption(option);
    await page.waitForTimeout(2000); // Pause to let the viewer see the table rebuild
  }
  const firstResultRow = page.locator('#nextBestFixes tbody tr').first();
  await firstResultRow.click();
  const drilldownPanel = page.locator('#drilldown');
  await expect(drilldownPanel).toBeVisible();


  // 4. Visual Review pages
  const jobRow2 = page.locator('#jobsTableBody tr', { hasText: 'goulartnogueira-visual-review-desktop-20261117-100102' });

  await jobRow2.getByRole('button', { name: /Visual Explorer/i })
    .or(jobRow2.getByRole('link', { name: /Visual Explorer/i }))
    .click();

  const buttons = [
    '#virtualScreenreaderLink',
    '#domTreeLink',
    '#tabMapLink',
    '#contrastReportLink',
    '#colorblindReportLink'
  ];

  for (const button of buttons) {
    await page.locator(button).click();
    await expect(page.locator('#pageList')).toBeVisible();

    const pageItem = page.locator('.page-item.active');
    const urlMeta = pageItem.locator('.page-item-meta', { hasText: /^https?:\/\// });

    await expect(urlMeta).toBeVisible();
    const expectedUrl = (await urlMeta.textContent())?.trim() ?? '';
    expect(expectedUrl).not.toBe('');

    await pageItem.click();

    const detailMeta = page.locator('#detailMeta').or(page.locator('#pageUrl'));
    await expect(detailMeta).toBeVisible();
    await expect(detailMeta).toHaveText(expectedUrl);

    await clickFirstThreeSidebarEntries(page);
  }


  // 5. Open /docs page (Assuming the API Docs link points to a Swagger or similar page)
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);

  await page.locator('#swaggerLink').click();
  await page.locator('#copy-token-btn').click();
  const copiedText = await page.evaluate(() => navigator.clipboard.readText());

  await page.getByRole('button', { name: 'Authorize' }).click();
  await page.getByLabel('Value:').fill(copiedText);
  await page.getByRole('button', { name: 'Apply credentials' }).click();
  await page.getByRole('button', { name: 'Close' }).click();
  await page.locator('[data-path="/api/jobs/{job_id}/analysis"]').click();
  await page.locator('button', { hasText: 'Try it out' }).click();
  await page.getByPlaceholder('job_id').fill('goulartnogueira-code-check-mobile-20261113-154704');
  await page.getByRole('button', { name: 'Execute' }).click();
  await expect(page.locator('.responses-wrapper .response-col_status').first()).toContainText('200');


  // 6. Component Learning Editor[
  await page.locator('#editorLink').click();
  await expect(page.locator('h1', { hasText: 'Component Learning Inspector' })).toBeVisible();

  const qualityFilter = page.locator('#qualityFilter');
  await qualityFilter.selectOption('strong'); // Pause for visual effect

  await qualityFilter.selectOption('All entries'); // Reverting to "All entries"

  const componentFilter = page.locator('#componentFilter');
  await componentFilter.selectOption('link');
  await componentFilter.selectOption('heading');
  await componentFilter.selectOption('All components');

  await qualityFilter.selectOption('Low confidence only');

  const noisyEntriesLocator = page.locator('#noisyEntries');
  const purgeNoisyBtn = page.locator('#purgeNoisyBtn');

  await expect(noisyEntriesLocator).toBeVisible();
  const initialNoisyText = (await noisyEntriesLocator.textContent())?.trim() ?? '0';
  const initialNoisyCount = Number(initialNoisyText);

  expect(initialNoisyCount).toBeGreaterThan(0);

  page.once('dialog', async (dialog) => {
    expect(dialog.type()).toBe('confirm');
    expect(dialog.message()).toContain(`delete ${initialNoisyCount} entry/entries`);
    await dialog.accept();
  });

  const [purgeResponse] = await Promise.all([
    page.waitForResponse(
      (res) =>
        res.url().includes('/api/learn-component/bulk-delete') &&
        res.request().method() === 'POST'
    ),
    purgeNoisyBtn.click(),
  ]);

  expect(purgeResponse.ok()).toBeTruthy();
  await expect(noisyEntriesLocator).toHaveText('0');

});
