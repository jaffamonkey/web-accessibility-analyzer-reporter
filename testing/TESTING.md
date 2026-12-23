# Testing Guide: Systemic Accessibility Analyzer

End-to-end (E2E) testing is powered by **Playwright** (`@playwright/test`), structured into a lightweight authenticated seed, modular regression specs, and **Playwright Test Agents** (Planner, Generator, Healer) for AI-assisted test creation and maintenance.

---

## Repository Structure

```text
├── .env                          # Gitignored E2E credentials & target BASE_URL
├── playwright.config.ts          # Test runner configuration
├── specs/                        # Human-readable Markdown test plans (Planner output)
│   ├── visual-explorer-tabmap.md
│   ├── visual-explorer-screenreader.md
│   ├── visual-explorer-dom-tree.md
│   ├── visual-explorer-contrast.md
│   └── visual-explorer-cvd.md
├── tests/
│   ├── seed.spec.ts              # Minimal login seed used by Playwright Agents
│   └── *.spec.ts                 # Isolated E2E regression tests
└── demos/
    └── walkthrough.spec.ts       # Slow-paced video recording script (kept separate from CI tests)
```

> **Why keep `demos/` separate from `tests/`?** Demo scripts intentionally use `waitForTimeout()` and smooth scrolling for video capture. Keeping them out of `tests/` prevents AI agents from imitating arbitrary sleeps when generating regression tests.

---

## Prerequisites & Setup

1. Install Node dependencies and Playwright browsers:

```bash
npm install
npx playwright install chromium
```

2. Configure E2E environment variables in `.env` (never hardcode credentials in `.spec.ts` files):

```ini
BASE_URL=[https://your-staging-url.up.railway.app](https://your-staging-url.up.railway.app)
E2E_EMAIL=staging-test-user@example.com
E2E_PASSWORD=your-staging-password
```

> **Staging routing note:** `hub.js` routes job submissions to the staging Railway worker only when `window.location.hostname` contains `staging`. Always verify `BASE_URL` includes `staging` before running tests that submit jobs, so test traffic never hits the production worker.

---

## Running Tests

```bash
# Run the entire E2E suite
npx playwright test

# Verify the login seed on its own
npx playwright test tests/seed.spec.ts

# Run a single spec file
npx playwright test tests/visual-explorer-tabmap.spec.ts

# Run in interactive UI mode (best for debugging locators and network timing)
npx playwright test --ui

# Run headed in a visible browser window
npx playwright test --headed

# Open the last HTML test report
npx playwright show-report
```

To run the video walkthrough choreography script separately:

```bash
npx playwright test demos/walkthrough.spec.ts
```

---

## Core Test Suites

Tests are split into independent, authenticated journeys (each starting on `/hub` via `beforeEach` or `seed.spec.ts`):

1. **Hub — Code Check Submission:** Fills target URLs, device type, engine checkboxes, and optional site-auth fields.
2. **Hub — Visual Review Configuration:** Toggles between Code Check and Visual Review modes and validates form state.
3. **Dashboard — Grouping & Drilldown:** Verifies `#fixGroupBy` re-groups `#nextBestFixes` rows and clicking a row populates `#drilldown`.
4. **Visual Explorer (5 Views):** Validates sidebar page selection, metadata updates, transcript/DOM tree rendering, contrast filtering, and completed (`naturalWidth > 0`) images across Virtual Screenreader, DOM Tree Explorer, Tab Map, Contrast Report, and CVD Report.
5. **API Docs (`/docs`):** Grants clipboard permissions, copies the active Lifetime session token, authorises Swagger UI, and executes `GET /api/jobs/{job_id}/analysis`.
6. **Component Learning Editor:** Tests quality/component filters and confirms noisy-entry bulk purge updates the UI count after `/api/learn-component/bulk-delete` returns `200`.

---

## AI-Assisted Testing with Playwright Test Agents

Playwright ships three built-in agent roles—**Planner**, **Generator**, and **Healer**—that interact with the live staging browser over MCP so locators and assertions are verified against the real DOM rather than guessed from static code.

### 1. Initialise or Refresh Agents

Run once (and re-run after upgrading `@playwright/test`):

```bash
npx playwright init-agents --loop=vscode
# Alternatives: --loop=claude | --loop=codex | --loop=opencode
```

### 2. The Three-Stage Workflow

1. **Verify the Seed:** Confirm `tests/seed.spec.ts` passes cleanly against staging. Keep the seed minimal (login + Hub heading assertion only) because agents execute it before every exploration turn.
2. **Plan (`planner`):** Start a chat in Planner mode and point it at one feature area with explicit safety rules:
   > Use `tests/seed.spec.ts` to log into staging, explore the Component Learning Editor filters (read-only; do not click Purge or submit jobs), and write a Markdown plan to `specs/component-learning.md`.
3. **Review & Edit the Spec:** Check the generated Markdown in `specs/`, trim unnecessary scenarios, and add domain-specific edge cases.
4. **Generate (`generator`):** Start a **new** chat, switch to the Generator agent, attach the Markdown file (e.g. `#file:specs/visual-explorer-contrast.md`), and generate **1–2 scenarios at a time**:
   > Generate Playwright tests for Scenarios 1 and 2 of `specs/visual-explorer-contrast.md` using `tests/seed.spec.ts` and save them under `tests/`.
5. **Heal (`healer`):** When a UI change breaks an existing spec, hand the failing test to the Healer agent. **Always review Healer diffs before committing** to ensure it fixed a drifted locator rather than weakening a legitimate assertion.

---

## Conventions & Known Gotchas

* **No arbitrary sleeps in regression specs:** Prefer web-first assertions (`await expect(...).toBeVisible()`, `toHaveText()`, `waitForResponse()`) over `page.waitForTimeout()`.
* **Protect staging/prod state:** Mark exploratory specs as read-only unless explicitly testing mutations. For destructive actions (`POST /jobs`, `POST /api/learn-component/bulk-delete`, `POST /api/submit-message`), run only against staging or stub the request with `page.route()`.
* **Register dialog listeners before clicking:** For native `confirm()` prompts (such as `#purgeNoisyBtn`), always attach `page.once('dialog', ...)` *before* calling `.click()`.
* **Clipboard access in `/docs` tests:** Grant `['clipboard-read', 'clipboard-write']` on the browser `context` before testing the Copy Token button in headless mode.
* **Duplicate page titles in Visual Explorer sidebars:** Some audited sites share identical `<title>` values across multiple URLs (e.g. `/shop` and `/contactus`). Target `#pageList .page-item` entries by their URL text rather than page title to avoid strict-mode collisions.
* **URL detail element IDs across Visual Explorer tabs:** Virtual Screenreader, DOM Tree Explorer, and Tab Map render the selected URL in `#detailMeta`, whereas Contrast Report and CVD Report render it in `#pageUrl`. Use `page.locator('#detailMeta').or(page.locator('#pageUrl'))` in shared helpers.
* **Dashboard hydration timing:** `/jobs/{job_id}/dashboard` renders `0` placeholders initially until `data/analysis.json` resolves. Always assert on loaded content (e.g. `#nextBestFixes tbody tr` visible) rather than reading card text immediately after navigation.