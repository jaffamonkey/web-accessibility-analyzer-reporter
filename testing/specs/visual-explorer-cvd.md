# Color Vision Deficiency (CVD) Report Test Plan

## Scope

Read-only exploration of the existing staging result
`penny-juice-desktop-visual-20261123-023533`. Verify the Color Vision
Deficiency (CVD) Report renders all four colour-blindness emulation images for
two pages chosen from the `Pages` side menu, with no broken images or panel
errors.

## Seed and Navigation

1. Run `tests/seed.spec.ts` to sign in and open the Hub.
2. In `Your Recent Audits`, locate the row named
   `penny-juice-desktop-visual-20261123-023533`.
3. Click its `Visual Explorer` link.
4. From the top navigation bar, click `#colorblindReportLink`
   (`Color Vision Deficiency (CVD) Report`).
5. Do not start, submit, delete, or otherwise modify any audit.

## Live Observations

- The page heading is `Color Vision Deficiency (CVD) Report`.
- The `Pages` side menu (`#pageList`) contains six `.page-item` entries (no
  sidebar search filter on this page).
- Note that two entries share the title `Penny Juice - Shop Organic Juices`
  (`https://penny-juice.com/shop` and `https://penny-juice.com/contactus`);
  target sidebar items by URL text rather than title alone.
- Page metadata renders in `#detailTitle`, `#pageTitle`, and `#pageUrl` (note:
  this view uses `#pageUrl` rather than `#detailMeta`).
- Selecting a page renders four `.image-card` panels inside `#results`:
  - `Protanopia (Red-Blind)`
  - `Deuteranopia (Green-Blind)`
  - `Tritanopia (Blue-Blind)`
  - `Achromatopsia (Grayscale)`
- Each `.image-card` contains an `<img>` inside `.image-wrapper` that loads a
  full-page simulation screenshot with non-zero natural width.

## Scenario 1: Verify all four CVD simulation panels for the homepage

1. On `Color Vision Deficiency (CVD) Report`, verify `#colorblindReportLink`
   has `aria-current="page"`.
2. Wait for `#pageList .page-item` to render six pages.
3. Click the sidebar entry containing `https://penny-juice.com` (homepage).
4. Verify `#detailTitle` and `#pageTitle` show
   `Penny Juice - Organic, Plant-Based, and Natural Juices Website`, and
   `#pageUrl` shows `https://penny-juice.com`.
5. Verify `#results .image-card` has a count of 4 with headers:
   `Protanopia (Red-Blind)`, `Deuteranopia (Green-Blind)`,
   `Tritanopia (Blue-Blind)`, and `Achromatopsia (Grayscale)`.
6. Verify all 4 `<img>` elements inside `#results .image-card` finish loading
   (`complete === true` and `naturalWidth > 0`).
7. Verify no `.empty-state` error message is present in `#results`.

## Scenario 2: Verify switching pages updates metadata and simulation images

1. Capture the four `src` attributes of the currently rendered homepage CVD
   images.
2. Click the sidebar entry containing `https://penny-juice.com/shop`.
3. Verify `#detailTitle` and `#pageTitle` update to
   `Penny Juice - Shop Organic Juices`, and `#pageUrl` updates to
   `https://penny-juice.com/shop`.
4. Verify `#results .image-card` still renders all 4 simulation headings.
5. Verify all 4 `<img>` elements complete with `naturalWidth > 0` and their
   `src` values differ from the homepage images.
6. Verify no `.empty-state` error message is present in `#results`.

## Error Checks and Safety

- After each page selection, wait for all four simulation images to finish
  loading (`complete && naturalWidth > 0`) or for an explicit `.empty-state`
  error to appear; fail if neither occurs within the test timeout.
- Treat any `.empty-state` (`Failed to load manifest`, `Error generating
  screenshots`, `Image could not be loaded.`), any broken image
  (`naturalWidth === 0`), page errors, console errors, and failed image
  responses as failures.
- Do not interact with job submission, deletion, or other mutating actions.