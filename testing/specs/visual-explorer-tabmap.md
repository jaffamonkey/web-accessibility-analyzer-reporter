# Visual Explorer Test Plan

## Scope

Read-only exploration of the existing staging result
`penny-juice-desktop-visual-20261123-023533`. Verify both visual panels render
content for two pages chosen from the `Pages` side menu, with no panel errors.

## Seed and Navigation

1. Run `tests/seed.spec.ts` to sign in and open the Hub.
2. In `Your Recent Audits`, locate the row named
   `penny-juice-desktop-visual-20261123-023533`.
3. Click its `Visual Explorer` link. On staging, this link opens
   `Virtual Screenreader Output`.
4. From that result page's top navigation, click `Tab Map` to open the Visual
   Explorer page with the `Tab Map` and `Preview` panels.
5. Do not start, submit, delete, or otherwise modify any audit.

## Live Observations

- The target result has six pages in its Pages side menu.
- The first two entries observed were:
  - `Penny Juice - Shop Organic Juices` — `https://penny-juice.com/shop`
  - `Penny Juice - Organic, Plant-Based, and Natural Juices Website` —
    `https://penny-juice.com`
- Both visual panels rendered an image for both pages; each image completed
  with a natural width of 1920 pixels.
- The page title and URL metadata updated to match each selected page and
  active panel.
- No `.error-box` or empty-state messages appeared in the content panel after
  selecting a page.
- No browser page errors, console errors, or failed visual image responses
  were observed during the checks.

## Scenario 1: Verify Tab Map content for two pages

1. On the Visual Explorer page, select the `Tab Map` button.
2. Verify it is active (`aria-pressed="true"`).
3. From the Pages side menu, click `Penny Juice - Shop Organic Juices`.
4. Verify the detail title identifies the page and Tab Map view.
5. Verify the URL metadata is `https://penny-juice.com/shop`.
6. Verify `#previewArea` contains an image with non-zero natural width.
7. Verify no error box or empty-state message is present in `#previewArea`.
8. Click `Penny Juice - Organic, Plant-Based, and Natural Juices Website`.
9. Verify the title, URL metadata, and rendered image match that page.
10. Verify the content panel has no error or empty-state message.

## Scenario 2: Verify Preview content for two pages

1. Select the `Preview` button.
2. Verify it is active (`aria-pressed="true"`).
3. Click `Penny Juice - Shop Organic Juices` in the Pages side menu.
4. Verify the detail title identifies the page and Visual preview view.
5. Verify the URL metadata is `https://penny-juice.com/shop`.
6. Verify `#previewArea` contains an image with non-zero natural width.
7. Verify no error box or empty-state message is present in `#previewArea`.
8. Click `Penny Juice - Organic, Plant-Based, and Natural Juices Website`.
9. Verify the title, URL metadata, and rendered image match that page.
10. Verify the content panel has no error or empty-state message.

## Error Checks and Safety

- After each page selection, wait for the image to load or for an explicit
  error state to appear; fail if neither occurs within the test timeout.
- Treat `.error-box`, an unexpected `.preview-empty` state, a broken image
  (`naturalWidth === 0`), page errors, and console errors as failures.
- Do not click `Open full view` unless explicitly added to scope; this plan
  checks the page content panels only.
- Do not interact with job submission, deletion, or other mutating actions.
