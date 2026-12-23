// spec: specs/hub-form.md
// seed: tests/seed.spec.ts

import { test, expect, type Page } from '@playwright/test';
import 'dotenv/config';

let jobSubmissionAttempted = false;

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

test.describe('Hub Job Submission Form', () => {
  test.beforeEach(async ({ page }) => {
    jobSubmissionAttempted = false;
    await page.route('**/jobs', async (route) => {
      if (route.request().method() === 'POST') {
        jobSubmissionAttempted = true;
        await route.abort();
        return;
      }

      await route.continue();
    });

    await loginToHub(page);
  });

  test.afterEach(() => {
    expect(jobSubmissionAttempted).toBe(false);
  });

  test('Verify default form state', async ({ page }) => {
    // 1. Open the Hub after authentication.
    await expect(page.locator('#adminPanel')).toBeVisible();

    // 2. Verify the launch form and Job Name are visible.
    await expect(page.getByRole('heading', { name: 'Launch New Analysis' })).toBeVisible();
    await expect(page.getByLabel('Job Name')).toBeVisible();

    // 3. Verify Code Check is selected.
    await expect(page.locator('input[name="job_type"][value="code"]')).toBeChecked();

    // 4. Verify the default WCAG level is AA.
    await expect(page.locator('#target_wcag_level')).toHaveValue('AA');

    // 5. Verify Desktop is the selected device.
    await expect(page.locator('#device_type')).toHaveValue('desktop');

    // 6. Verify no analysis engine is selected initially.
    await expect(page.locator('input[name="tools"]:checked')).toHaveCount(0);

    // 7-8. Verify the engine and WCAG sections are visible.
    await expect(page.locator('#engine-selection-section')).toBeVisible();
    await expect(page.locator('#wcag-level-section')).toBeVisible();

    // 9. Verify the URL hint matches the signed-in account tier.
    await expect(page.locator('#urlLimitHint')).toHaveText(
      /Maximum (?:5 URLs with free tier|30 URLs for lifetime subscribers)/
    );
  });

  test('Switch between job types', async ({ page }) => {
    // 1-2. Select Code Check and verify its sections are visible.
    await page.locator('input[name="job_type"][value="code"]').check();
    await expect(page.locator('#engine-selection-section')).toBeVisible();
    await expect(page.locator('#wcag-level-section')).toBeVisible();

    // 3-5. Switch to Visual Review and verify its layout changes.
    await page.locator('input[name="tools"][value="axe-core"]').check();
    await page.locator('input[name="job_type"][value="visual"]').check();
    await expect(page.locator('#engine-selection-section')).toBeHidden();
    await expect(page.locator('#wcag-level-section')).toBeHidden();
    await expect(page.locator('#job-name-section')).toHaveCSS('grid-column-start', '1');
    await expect(page.locator('#job-name-section')).toHaveCSS('grid-column-end', '-1');

    // 6-8. Return to Code Check and confirm the engine selection is preserved.
    await page.locator('input[name="job_type"][value="code"]').check();
    await expect(page.locator('#engine-selection-section')).toBeVisible();
    await expect(page.locator('#wcag-level-section')).toBeVisible();
    await expect(page.locator('input[name="tools"][value="axe-core"]')).toBeChecked();
  });

  test('Exercise URL limits without submitting', async ({ page }) => {
    // 1. Select Code Check.
    await page.locator('input[name="job_type"][value="code"]').check();

    // 2-3. Enter one URL and verify the textarea retains it.
    const urlsField = page.locator('#target_urls');
    await urlsField.fill('https://example.com/');
    await expect(urlsField).toHaveValue('https://example.com/');

    // 4. Enter multiple newline-separated URLs and verify each line is retained.
    const sampleUrls = ['https://example.com/', 'https://example.com/about', 'https://example.com/contact'];
    await urlsField.fill(sampleUrls.join('\n'));
    await expect(urlsField).toHaveValue(sampleUrls.join('\n'));

    // 5-7. Exercise the tier's maximum and maximum-plus-one without submitting.
    const urlLimitHint = await page.locator('#urlLimitHint').innerText();
    expect(urlLimitHint).toMatch(/Maximum (?:5 URLs with free tier|30 URLs for lifetime subscribers)/);
    const maxAllowedUrls = urlLimitHint.includes('Maximum 30 URLs') ? 30 : 5;
    const urlsAtLimit = Array.from({ length: maxAllowedUrls }, (_, index) =>
      `https://example.com/page-${index + 1}`
    );
    await urlsField.fill(urlsAtLimit.join('\n'));
    await expect(urlsField).toHaveValue(urlsAtLimit.join('\n'));
    expect((await urlsField.inputValue()).split('\n')).toHaveLength(maxAllowedUrls);

    const urlsOverLimit = [...urlsAtLimit, `https://example.com/page-${maxAllowedUrls + 1}`];
    await urlsField.fill(urlsOverLimit.join('\n'));
    await expect(urlsField).toHaveValue(urlsOverLimit.join('\n'));
    expect((await urlsField.inputValue()).split('\n')).toHaveLength(maxAllowedUrls + 1);
    await expect(page.locator('#submit_job')).toHaveText('Start Audit');
  });

  test('Toggle analysis engines', async ({ page }) => {
    // 1. Select Code Check.
    await page.locator('input[name="job_type"][value="code"]').check();

    // 2. Verify all analysis engine checkboxes are available.
    const engineValues = [
      'axe-core',
      'pa11y-axe',
      'pa11y-htmlcs',
      'html-sniffer',
      'lighthouse',
      'ibm',
      'alfa',
      'a11yhawk',
      'oobee',
      'speca11y',
      'uuv',
    ];
    await expect(page.locator('input[name="tools"]')).toHaveCount(engineValues.length);
    for (const value of engineValues) {
      await expect(page.locator(`input[name="tools"][value="${value}"]`)).toHaveCount(1);
    }

    // 3-6. Select Axe-Core and Lighthouse and verify both selections.
    const axeCore = page.locator('input[name="tools"][value="axe-core"]');
    const lighthouse = page.locator('input[name="tools"][value="lighthouse"]');
    await axeCore.check();
    await expect(axeCore).toBeChecked();
    await lighthouse.check();
    await expect(axeCore).toBeChecked();
    await expect(lighthouse).toBeChecked();

    // 7-9. Clear both selections, verify, then leave one engine selected.
    await axeCore.uncheck();
    await lighthouse.uncheck();
    await expect(axeCore).not.toBeChecked();
    await expect(lighthouse).not.toBeChecked();
    await axeCore.check();
    await expect(axeCore).toBeChecked();
  });

  test('Optional authentication fields', async ({ page }) => {
    const authenticationDetails = page.locator('.section details');

    // 1-2. Expand the optional fields and verify each field is visible.
    await page.getByText('Show authentication fields (Optional)', { exact: true }).click();
    await expect(authenticationDetails).toHaveAttribute('open', '');
    const loginUrl = page.locator('#login_entry_url');
    const username = page.locator('#username');
    const password = page.locator('#password');
    await expect(page.getByLabel('Login page URL')).toBeVisible();
    await expect(page.getByLabel('Username')).toBeVisible();
    await expect(page.getByLabel('Password', { exact: true })).toBeVisible();

    // 3-4. Fill the fields with fictional values and verify they are retained.
    await loginUrl.fill('https://example.invalid/login');
    await username.fill('tester@example.invalid');
    await password.fill('not-a-real-password');
    await expect(loginUrl).toHaveValue('https://example.invalid/login');
    await expect(username).toHaveValue('tester@example.invalid');
    await expect(password).toHaveValue('not-a-real-password');

    // 5-6. Collapse and reopen the optional fields and verify the values persist.
    await page.getByText('Show authentication fields (Optional)', { exact: true }).click();
    await expect(authenticationDetails).not.toHaveAttribute('open', '');
    await page.getByText('Show authentication fields (Optional)', { exact: true }).click();
    await expect(authenticationDetails).toHaveAttribute('open', '');
    await expect(loginUrl).toHaveValue('https://example.invalid/login');
    await expect(username).toHaveValue('tester@example.invalid');
    await expect(password).toHaveValue('not-a-real-password');

    // 7. Clear the authentication values.
    await loginUrl.fill('');
    await username.fill('');
    await password.fill('');
    await expect(loginUrl).toHaveValue('');
    await expect(username).toHaveValue('');
    await expect(password).toHaveValue('');
  });

  test('Device and WCAG controls', async ({ page }) => {
    // 1-4. Change the device to Mobile and return it to Desktop.
    await page.locator('#device_type').selectOption('mobile');
    await expect(page.locator('#device_type')).toHaveValue('mobile');
    await page.locator('#device_type').selectOption('desktop');
    await expect(page.locator('#device_type')).toHaveValue('desktop');

    // 5-6. Select each WCAG level and leave AAA selected.
    const wcagLevel = page.locator('#target_wcag_level');
    for (const level of ['A', 'AA', 'AAA']) {
      await wcagLevel.selectOption(level);
      await expect(wcagLevel).toHaveValue(level);
    }

    // 7-8. Verify the WCAG field hides for Visual Review and restores its value.
    await page.locator('input[name="job_type"][value="visual"]').check();
    await expect(page.locator('#wcag-level-section')).toBeHidden();
    await page.locator('input[name="job_type"][value="code"]').check();
    await expect(page.locator('#wcag-level-section')).toBeVisible();
    await expect(wcagLevel).toHaveValue('AAA');
  });
});
