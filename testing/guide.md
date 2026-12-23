tests/seed.spec.ts is literally just the starting line. Its only job is to log into staging and drop the browser onto /hub so the AI agent can explore your authenticated app instead of getting stuck staring at /login.html.

When you come back to this after a few weeks away, it helps to keep the two tracks mentally separate:

Your 6 split tests are your own hand-crafted E2E suite.

The Seed + Agents flow is a three-step loop for getting Playwright to explore staging and write new tests for you.

How the 3 Pieces Fit Together

Seed (tests/seed.spec.ts) — A 10-line test that logs into staging and asserts the Hub heading is visible. Nothing else. Every time an agent wants to inspect the app, it runs this first.

Planner Agent — Runs your seed in a real browser, pokes around whatever corner of the app you point it at (say, the Hub form or a Dashboard), and writes a plain-English Markdown plan under specs/ (e.g., specs/hub-form.md).

Generator Agent — Reads that Markdown plan, clicks through the live staging DOM via MCP to prove every locator actually resolves, and writes a runnable .spec.ts file under tests/.

What a Generated Test Actually Looks Like
Instead of the timed pauses and smoothScroll choreography in a demo script, the Generator writes clean, web-first Playwright code with test.step blocks and role-based locators verified live against your DOM. For your Dashboard drill-down, it comes out looking roughly like this:

TypeScript
// spec: specs/dashboard.md
// seed: tests/seed.spec.ts

import { test, expect } from '@playwright/test';

test.describe('Dashboard Remediation Table', () => {
  test('regroups findings and opens drilldown panel', async ({ page }) => {
    await test.step('Open the first completed Code Check dashboard', async () => {
      await page.goto('/login.html');
      await page.getByLabel('Email').fill(process.env.E2E_EMAIL!);
      await page.getByLabel('Password').fill(process.env.E2E_PASSWORD!);
      await page.getByRole('button', { name: /sign in|log in/i }).click();

      await page.getByRole('link', { name: 'View Dashboard' }).first().click();
      await expect(page.getByRole('heading', { name: 'Systemic Accessibility Analyzer' })).toBeVisible();
    });

    await test.step('Switch grouping to Component and inspect first fix candidate', async () => {
      await page.locator('#fixGroupBy').selectOption('component');
      const firstRow = page.locator('#nextBestFixes tbody tr').first();
      await expect(firstRow).toBeVisible();

      await firstRow.click();
      await expect(page.locator('#drilldown')).toBeVisible();
      await expect(page.locator('#drilldown-title')).toContainText('Fix Candidate:');
    });
  });
});
Notice the big payoff: because it executes each step in a live browser while writing the file, it catches strict-mode clashes, missing labels, or flaky selectors during generation rather than hallucinating them from static source code.

Fastest Way to See It in Action (5 Minutes)

Pick one small, safe slice of staging so you can watch the full loop without waiting ages:

Verify your tiny tests/seed.spec.ts passes on its own: npx playwright test tests/seed.spec.ts.

In your chat panel, switch to the Planner agent and prompt:

Use tests/seed.spec.ts to log into staging, explore the Hub job submission form (toggles, URL limits, engine checkboxes—do not submit a real job), and save a test plan to specs/hub-form.md.

Skim specs/hub-form.md, switch to the Generator agent, attach specs/hub-form.md, and prompt:

Start a fresh chat session so the Planner's instructions aren't lingering in the context, then switch agents directly in the chat picker:

Open Copilot Chat in VS Code and click the New Chat (+) button.

Click the Agent dropdown at the bottom of the chat box (where Planner is currently selected) and choose 🎭 generator (or Playwright Generator).

Attach the Markdown plan the Planner just wrote—either click Add Context or type #file:specs/your-plan.md.

Prompt it to build just one or two sections first rather than the entire spec at once, for example:

Generate Playwright tests for scenarios 1 and 2 of testing/specs/visual-explorer-screenreader using testing/tests/seed.spec.ts and save them under testing/tests/visualexplorer.screenreader.spec.ts

Generate Playwright tests for the first two scenarios in specs/hub-form.md.

Run the generated file with npx playwright test and judge for yourself whether the output is worth keeping.


Generate Playwright tests for all 2 scenarios in testing/specs/visual-explorer.md using testing/tests/seed.spec.ts and save them under testing/tests/visualexplorer.spec.ts.

