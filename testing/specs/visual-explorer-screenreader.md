# Virtual Screenreader Output Test Plan

## Scope

Read-only exploration of the existing staging result
`penny-juice-desktop-visual-20261123-023533`. Verify the Virtual Screenreader
Output page renders linearized transcripts for two pages chosen from the
`Pages` side menu, supports sidebar page filtering, and produces no errors.

## Seed and Navigation

1. Run `tests/seed.spec.ts` to sign in and open the Hub.
2. In `Your Recent Audits`, locate the row named
   `penny-juice-desktop-visual-20261123-023533`.
3. Click its `Visual Explorer` link. On staging, this opens
   `Virtual Screenreader Output` directly (`#virtualScreenreaderLink` marked
   with `aria-current="page"`).
4. Do not start, submit, delete, or otherwise modify any audit.

## Live Observations

- The page heading is `Virtual Screenreader Output`.
- The `Pages` side menu (`#pageList`) contains six `.page-item` entries, each
  showing the page title, URL, and line count (e.g. `48 lines`, `93 lines`).
- Note that two entries share the title `Penny Juice - Shop Organic Juices`
  (`https://penny-juice.com/shop` and `https://penny-juice.com/contactus`);
  target sidebar items by URL text rather than title alone to avoid strict-mode
  collisions.
- The first two entries observed were:
  - `Penny Juice - Organic, Plant-Based, and Natural Juices Website` —
    `https://penny-juice.com` (`48 lines`)
  - `Penny Juice - Shop Organic Juices` — `https://penny-juice.com/shop`
    (`93 lines`)
- Selecting a page populates `#detailTitle`, `#detailMeta` (URL), and
  `#transcript` with non-empty linearized accessibility output (roles, links,
  lists, and text).
- A `Copy transcript` button (`#copyBtn`) and sidebar `Filter pages...` input
  (`#searchInput`) are visible and interactive.

## Scenario 1: Verify screenreader transcript for two pages

1. On `Virtual Screenreader Output`, verify the `Virtual Screenreader` nav link
   has `aria-current="page"`.
2. Wait for `#pageList .page-item` to render six pages.
3. Click the sidebar entry containing `https://penny-juice.com` (exact homepage
   entry).
4. Verify `#detailTitle` shows
   `Penny Juice - Organic, Plant-Based, and Natural Juices Website`.
5. Verify `#detailMeta` shows `https://penny-juice.com`.
6. Verify `#transcript` is visible, contains non-empty linearized output (e.g.
   `link,` / `list`), and does not contain an error message.
7. Store the homepage transcript text, then click the sidebar entry containing
   `https://penny-juice.com/shop`.
8. Verify `#detailTitle` updates to `Penny Juice - Shop Organic Juices` and
   `#detailMeta` updates to `https://penny-juice.com/shop`.
9. Verify `#transcript` is non-empty and differs from the homepage transcript.

## Scenario 2: Verify sidebar page filtering and empty state

1. Type `blog` into `#searchInput` (`Filter pages...`).
2. Verify `#pageList .page-item` narrows to 1 visible entry matching
   `https://penny-juice.com/blog`.
3. Type `no-such-page-xyz` into `#searchInput`.
4. Verify `#pageList` displays the `.empty` state (`No matching pages`).
5. Clear `#searchInput` and verify all six pages return in `#pageList`.
6. Verify `#copyBtn` (`Copy transcript`) is visible and enabled.

## Error Checks and Safety

- Treat any `#transcript` text starting with
  `Could not load virtual screenreader output`, `Could not determine job ID`,
  or `Failed to load`, as well as page errors, console errors, and failed JSON
  responses, as failures.
- Do not interact with job submission, deletion, or other mutating actions.