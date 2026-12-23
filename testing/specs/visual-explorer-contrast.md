# Color Contrast Report Test Plan

## Scope

Read-only exploration of the existing staging result
`penny-juice-desktop-visual-20261123-023533`. Verify the Color Contrast Report
renders summary metrics and contrast pair cards for two pages from the `Pages`
side menu, supports filtering and sorting controls, and produces no errors.

## Seed and Navigation

1. Run `tests/seed.spec.ts` to sign in and open the Hub.
2. In `Your Recent Audits`, locate the row named
   `penny-juice-desktop-visual-20261123-023533`.
3. Click its `Visual Explorer` link.
4. From the top navigation bar, click `Contrast Report`
   (`#contrastReportLink`).
5. Do not start, submit, delete, or otherwise modify any audit.

## Live Observations

- The page heading is `Color Contrast Report`.
- The `Pages` side menu (`#pageList`) contains six `.page-item` entries with a
  `Filter pages...` input (`#pageSearchInput`).
- Note that two entries share the title `Penny Juice - Shop Organic Juices`
  (`https://penny-juice.com/shop` and `https://penny-juice.com/contactus`);
  target sidebar items by URL text rather than title alone.
- For the homepage (`https://penny-juice.com`), summary metrics display:
  - `TOTAL PAIRS` (`#totalPairs`): `27`
  - `VISIBLE FAILURES` (`#visibleFailures`): `16`
  - `HIDDEN FAILURES` (`#hiddenFailures`): `11`
  - `WORST RATIO` (`#worstRatio`): `1.40`
- Page metadata renders in `#detailTitle`, `#pageTitle`, and `#pageUrl` (note:
  this view uses `#pageUrl` rather than `#detailMeta`).
- Default filter state has `#failedOnly` checked, `#visibleOnly` checked,
  `#showHidden` unchecked, `#sortSelect` set to `Worst contrast first`, and
  `#issueTypeSelect` set to `All text`.
- Result cards (`.result-card`) render inside `#results` with contrast ratios,
  severity/WCAG badges, FG/BG swatches, selectors, and optional preview
  thumbnails.

## Scenario 1: Verify contrast summary and result cards for two pages

1. On `Color Contrast Report`, verify `#contrastReportLink` has
   `aria-current="page"`.
2. Wait for `#pageList .page-item` to render six pages.
3. Click the sidebar entry containing `https://penny-juice.com` (homepage).
4. Verify `#detailTitle` and `#pageTitle` show
   `Penny Juice - Organic, Plant-Based, and Natural Juices Website`, and
   `#pageUrl` shows `https://penny-juice.com`.
5. Verify `#totalPairs`, `#visibleFailures`, `#hiddenFailures`, and
   `#worstRatio` display populated numeric values (not `-`).
6. Verify `#results .result-card` renders at least one contrast failure card
   with contrast ratio, swatches, and selector details, and no error
   `.empty-state` is shown.
7. Click the sidebar entry containing `https://penny-juice.com/shop`.
8. Verify `#detailTitle` and `#pageTitle` update to
   `Penny Juice - Shop Organic Juices`, `#pageUrl` updates to
   `https://penny-juice.com/shop`, and `#results .result-card` renders cleanly
   without error states.

## Scenario 2: Verify search, filter, and sort controls

1. With the homepage (`https://penny-juice.com`) selected, note the initial
   count of `.result-card` elements in `#results`.
2. Type `Instagram` into `#searchInput` (`Search text or selector`).
3. Verify `#results .result-card` narrows to matching cards containing
   `Instagram`.
4. Clear `#searchInput` and verify the full default card list returns.
5. Check `#showHidden` (`Include hidden items`) and uncheck `#visibleOnly`
   (`Visible only`); verify the displayed `.result-card` count increases to
   include hidden failures.
6. Change `#sortSelect` to `text` (or by label) and verify `#results` remains
   populated without errors.
7. Enter a non-matching term (`zzznomatch999`) in `#searchInput` and verify
   `#results .empty-state` shows `No results match the current filters.`.

## Error Checks and Safety

- Treat any `#results .empty-state` containing `Failed to load contrast report`
  or `Failed to load data`, broken thumbnail images (`naturalWidth === 0` where
  an `<img>` is rendered), page errors, console errors, and failed JSON
  responses as failures.
- Do not interact with job submission, deletion, or other mutating actions.