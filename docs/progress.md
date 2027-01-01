# Progress: Randwise financial advisor

## Task 1: session persistence, theme and `check` script (done)

- Figures and theme survive a reload and go when the tab closes. **Clear my data** is in the footer.
- `npm run check` runs lint, the app tests and the script tests.
- Fixed the dark-theme focus ring on the yellow hero card.

## Task 2: local live data helper (done)

- `npm start` runs the helper on port 4300 next to the dev server; `GET /api/live-data` returns
  checked tax-year and rates JSON.
- Fixed the SARS parser for the live pages: it could not read the 2027 brackets, rebates,
  thresholds or medical credits.
- Specs now read a pinned rates snapshot, which closes the Task 1 open issue.
- Carried forward until Task 4: s11F deduction, living-annuity limits, CGT, earliest RA age.

## Task 3: the app uses the live data (done)

- Calculators use the live SARS and SARB values, with the bundled files as the fallback.
- The header badge shows where the figures came from, and its panel lists bundled fields.
- At 375 px the badge wraps to four lines. Task 5 restyles it.

## Next

Task 4: fill the data gaps (Budget tax guide PDF, transfer duty, 2026 file).
