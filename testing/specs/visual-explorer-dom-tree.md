# DOM Tree Explorer Test Plan

## Scope

Read-only exploration of the existing staging result
`penny-juice-desktop-visual-20261123-023533`. Verify the DOM Tree Explorer
renders interactive hierarchical DOM trees for two pages chosen from the
`Scanned Pages` side menu, supports expand/collapse controls, and produces no
errors.

## Seed and Navigation

1. Run `tests/seed.spec.ts` to sign in and open the Hub.
2. In `Your Recent Audits`, locate the row named
   `penny-juice-desktop-visual-20261123-023533`.
3. Click its `Visual Explorer` link.
4. From the top navigation bar, click `DOM Tree Explorer` (`#domTreeLink`).
5. Do not start, submit, delete, or otherwise modify any audit.

## Live Observations

- The page heading is `DOM Tree Explorer`.
- The `Scanned Pages` side menu (`#pageList`) contains six `.page-item`
  entries with a `Filter pages...` input (`#searchInput`).
- Note that two entries share the title `Penny Juice - Shop Organic Juices`
  (`https://penny-juice.com/shop` and `https://penny-juice.com/contactus`);
  target sidebar items by URL text rather than title alone.
- Selecting a page populates `#detailTitle`, `#detailMeta` (URL),
  `#nodeCountBadge` (`Tree Loaded`), and `#treeViewer` with a root
  `.tree-node.tree-root` (`<body>`) and nested `.tree-node` elements.
- Toolbar controls include `Expand All` (`#expandAllBtn`), `Collapse All`
  (`#collapseAllBtn`), and `Copy Raw JSON` (`#copyJsonBtn`).
- Clicking `Collapse All` adds the `.collapsed` class to all non-root
  `.tree-node` elements and switches their `.tree-toggle` indicator from `▼`
  to `▶`; clicking `Expand All` restores them.

## Scenario 1: Verify DOM tree content for two pages

1. On `DOM Tree Explorer`, verify `#domTreeLink` has `aria-current="page"`.
2. Wait for `#pageList .page-item` to render six pages.
3. Click the sidebar entry containing `https://penny-juice.com` (homepage).
4. Verify `#detailTitle` shows
   `Penny Juice - Organic, Plant-Based, and Natural Juices Website` and
   `#detailMeta` shows `https://penny-juice.com`.
5. Verify `#nodeCountBadge` has text `Tree Loaded`.
6. Verify `#treeViewer .tree-node.tree-root` is visible and contains multiple
   nested `.tree-node` elements.
7. Click the sidebar entry containing `https://penny-juice.com/shop`.
8. Verify `#detailTitle` updates to `Penny Juice - Shop Organic Juices`,
   `#detailMeta` updates to `https://penny-juice.com/shop`, and `#treeViewer`
   re-renders a valid root and nested `.tree-node` hierarchy.

## Scenario 2: Verify Collapse All, Expand All, and single-node toggle

1. With a page's DOM tree loaded in `#treeViewer`, click `#collapseAllBtn`
   (`Collapse All`).
2. Verify the root `.tree-node.tree-root` does not have the `.collapsed` class,
   while child `.tree-node` elements inside it have `.collapsed` and display
   `▶` in their `.tree-toggle`.
3. Click `#expandAllBtn` (`Expand All`).
4. Verify `.tree-node.collapsed` count drops to `0`.
5. Click the `.tree-header` of the first collapsible child `.tree-node` and
   verify that node gains `.collapsed`; click it again and verify `.collapsed`
   is removed.
6. Verify `#copyJsonBtn` (`Copy Raw JSON`) is visible and enabled.

## Error Checks and Safety

- Treat `#treeViewer` error text (`Failed to load DOM tree report`,
  `Could not load DOM tree explorer`, `Could not determine job ID`), page
  errors, console errors, and failed JSON responses as failures.
- Do not interact with job submission, deletion, or other mutating actions.