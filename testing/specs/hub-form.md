# Hub Job Submission Form Test Plan

## Scope

Explore the authenticated staging Hub launch form without starting or submitting a real audit.

## Seed

- Start with `tests/seed.spec.ts`.
- Log in through `/login.html`.
- Wait for the `/api/user-jobs/` GET response.
- Verify the `Accessibility Analyzer Hub` heading is visible.
- Do not click `Start Audit` or dispatch a form submission that could create a job.

## Live Observations

- The default job type is `Code Check`.
- Default WCAG level: `AA`.
- Default device: `Desktop`.
- The URL hint for the inspected lifetime account is:
  `Enter one URL per line (Maximum 30 URLs for lifetime subscribers).`
- The engine section contains:
  - Axe-Core
  - Pa11y (Axe)
  - Pa11y (HTMLCS)
  - HTML CodeSniffer
  - Lighthouse
  - IBM Equal Access
  - Siteimprove Alfa
  - A11yHawk
  - Oobee
  - Speca11y
  - UUV
- Authentication fields are hidden inside `Show authentication fields (Optional)` and contain:
  - Login page URL
  - Username
  - Password
- Switching to `Visual Review` hides the engine and WCAG sections and expands the Job Name field across the full grid width.

## Scenario 1: Verify default form state

1. Open the Hub after authentication.
2. Verify `Launch New Analysis` and `Job Name` are visible.
3. Verify `Code Check` is selected.
4. Verify the target WCAG level is `AA`.
5. Verify `Desktop (default)` is selected.
6. Verify no engine checkbox is selected initially.
7. Verify the engine section is visible.
8. Verify the WCAG-level section is visible.
9. Verify the URL hint reflects the signed-in account tier.

## Scenario 2: Switch between job types

1. Select `Code Check`.
2. Verify the engine and WCAG sections are visible.
3. Select `Visual Review`.
4. Verify the engine and WCAG sections are hidden.
5. Verify the Job Name field spans the form grid.
6. Switch back to `Code Check`.
7. Verify the engine and WCAG sections are restored.
8. Verify prior engine selections are preserved across the toggle if any were made.

## Scenario 3: Exercise URL limits without submitting

1. Select `Code Check`.
2. Enter one URL in `URLs to test`.
3. Verify the field accepts a single line.
4. Enter several newline-separated URLs and verify each non-empty line is represented.
5. For the inspected lifetime tier, enter 30 URLs and verify the UI accepts the field without an immediate job submission.
6. Enter 31 URLs and verify no network request or audit creation occurs.
7. Repeat the boundary concept only as a browser-side validation check; do not submit the form.
8. For a free-tier account, expect the displayed hint and validation maximum to be 5 rather than 30.

## Scenario 4: Toggle analysis engines

1. Select `Code Check`.
2. Verify all named engine checkboxes exist.
3. Select `Axe-Core`.
4. Verify it is checked.
5. Select `Lighthouse`.
6. Verify both selections remain checked.
7. Clear both selections.
8. Verify neither remains checked.
9. Select at least one engine before ending the scenario.

## Scenario 5: Optional authentication fields

1. Expand `Show authentication fields (Optional)`.
2. Verify `Login page URL`, `Username`, and `Password` fields are present.
3. Enter clearly fictional values.
4. Verify the fields accept and retain those values.
5. Collapse and reopen the details block.
6. Verify the values remain in the inputs.
7. Clear the fields after the check.

## Scenario 6: Device and WCAG controls

1. Select `Mobile`.
2. Verify `Mobile` is the selected device.
3. Return to `Desktop`.
4. Verify `Desktop (default)` is selected.
5. For `Code Check`, try WCAG levels `A`, `AA`, and `AAA`.
6. Verify the final selection equals the requested level.
7. Switch to `Visual Review` and verify the WCAG control is hidden.
8. Return to `Code Check` and verify the previously selected level remains.

## Safety and Assertions

- Never click `Start Audit`.
- Never call `requestSubmit()` or dispatch `submit` on `#jobForm`.
- Intercept any submit-navigation or audit API request in tests and fail if one occurs.
- Use visible labels and stable IDs (`#target_urls`, `#job_name`, `#target_wcag_level`, `#device_type`, `#submit_job`) as locators.
- Use `input[name="job_type"]` and `input[name="tools"]` for toggle and engine checks.
- Restore all form controls to their initial values after exploration.
