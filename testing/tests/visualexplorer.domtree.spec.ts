// spec: specs/visual-explorer-dom-tree.md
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
  failedJsonResponses: string[];
};

async function loginToDomTree(page: Page): Promise<ErrorCapture> {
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
    if (response.status() >= 400 && response.url().includes('/dom-tree/')) {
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

  await Promise.all([
    page.waitForURL(/\/dom_tree\.html$/),
    page.locator('#domTreeLink').click(),
  ]);
  await expect(page.getByRole('heading', { name: 'DOM Tree Explorer' })).toBeVisible();
  await expect(page.locator('#pageList .page-item')).toHaveCount(6);
  return errors;
}

function pageEntry(page: Page, url: string) {
  return page.locator('#pageList .page-item').filter({
    has: page.getByText(url, { exact: true }),
  });
}

async function selectTreePage(page: Page, url: string, title: string) {
  const entry = pageEntry(page, url);
  await expect(entry).toHaveCount(1);
  await entry.click();
  await expect(page.locator('#detailTitle')).toHaveText(title);
  await expect(page.locator('#detailMeta')).toHaveText(url);
  await expect(page.locator('#nodeCountBadge')).toHaveText('Tree Loaded');
  await expect(page.locator('#treeViewer .tree-node.tree-root')).toBeVisible();
  await expect.poll(() => page.locator('#treeViewer .tree-node').count()).toBeGreaterThan(1);
}

async function expectNoDomTreeErrors(page: Page, errors: ErrorCapture) {
  await expect(page.locator('#treeViewer')).not.toContainText(
    /Failed to load DOM tree report|Could not load DOM tree explorer|Could not determine job ID/
  );
  expect(errors.pageErrors).toEqual([]);
  expect(errors.consoleErrors).toEqual([]);
  expect(errors.failedJsonResponses).toEqual([]);
}

test.describe('DOM Tree Explorer', () => {
  test('Verify DOM tree content for two pages', async ({ page }) => {
    const errors = await loginToDomTree(page);

    // 1. Verify the DOM Tree navigation item is marked as current.
    await expect(page.locator('#domTreeLink')).toHaveAttribute('aria-current', 'page');

    // 2-3. Wait for the Scanned Pages entries and select the homepage.
    await expect(page.locator('#pageList .page-item')).toHaveCount(6);
    await selectTreePage(page, homePageUrl, homePageTitle);

    // 4-6. Verify homepage metadata and its loaded nested tree hierarchy.
    await expect(page.locator('#detailTitle')).toHaveText(homePageTitle);
    await expect(page.locator('#detailMeta')).toHaveText(homePageUrl);
    await expect(page.locator('#nodeCountBadge')).toHaveText('Tree Loaded');
    await expect(page.locator('#treeViewer .tree-node.tree-root')).toBeVisible();
    await expect.poll(() => page.locator('#treeViewer .tree-node').count()).toBeGreaterThan(1);

    // 7-8. Select Shop and verify its metadata and re-rendered tree hierarchy.
    await selectTreePage(page, shopPageUrl, shopPageTitle);
    await expectNoDomTreeErrors(page, errors);
  });

  test('Verify Collapse All, Expand All, and single-node toggle', async ({ page }) => {
    const errors = await loginToDomTree(page);

    // 1. Load a page's DOM tree and collapse all non-root nodes.
    await selectTreePage(page, homePageUrl, homePageTitle);
    await page.locator('#collapseAllBtn').click();

    // 2. Verify the root remains expanded and child nodes collapse with right-pointing toggles.
    const root = page.locator('#treeViewer .tree-node.tree-root');
    await expect(root).not.toHaveClass(/collapsed/);
    const collapsedNodes = page.locator('#treeViewer .tree-node.collapsed');
    await expect(collapsedNodes.first()).toBeVisible();
    expect(await collapsedNodes.count()).toBeGreaterThan(0);
    await expect.poll(async () => collapsedNodes.evaluateAll((nodes) =>
      nodes.every((node) => node.querySelector('.tree-toggle')?.textContent === '▶')
    )).toBe(true);

    // 3-4. Expand all nodes and verify no collapsed nodes remain.
    await page.locator('#expandAllBtn').click();
    await expect(page.locator('#treeViewer .tree-node.collapsed')).toHaveCount(0);

    // 5. Toggle one collapsible child node off and on.
    const collapsibleChild = page.locator('#treeViewer .tree-node:not(.tree-root)')
      .filter({ has: page.locator('.tree-children') })
      .first();
    await expect(collapsibleChild).toBeVisible();
    const childHeader = collapsibleChild.locator(':scope > .tree-header');
    await childHeader.click();
    await expect(collapsibleChild).toHaveClass(/collapsed/);
    await expect(collapsibleChild.locator(':scope > .tree-header .tree-toggle')).toHaveText('▶');
    await childHeader.click();
    await expect(collapsibleChild).not.toHaveClass(/collapsed/);
    await expect(collapsibleChild.locator(':scope > .tree-header .tree-toggle')).toHaveText('▼');

    // 6. Verify Copy Raw JSON is available and the report has no load errors.
    await expect(page.locator('#copyJsonBtn')).toBeVisible();
    await expect(page.locator('#copyJsonBtn')).toBeEnabled();
    await expectNoDomTreeErrors(page, errors);
  });
});
