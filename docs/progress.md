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

## Task 4: fill the data gaps (done)

- The scout and the helper read the Budget tax guide and the living annuity notice (PDF), and the
  SARS transfer duty page. Every field of 2026/27 is now read from an official source.
- New fields: `transferDuty` and `provisionalTaxExemption`. Added `2026.json` (2025/26).
- Confirmed the R430 000 RA cap, R46 000 TFSA limit and R50 000 CGT exclusion. `2027.json` is
  `verified`.

## Task 5: calm finance design (done)

- Neutral surfaces, one blue accent, status tones (success, warning, danger, info) in both themes.
- Rail grouped into Home, Plan and Tools. Profile joins in Task 7.
- Added a scenario band to the line chart (used in Task 8) and a donut atom (used in Task 10).

## Tasks 6 and 7: financial profile, setup wizard and profile page (done, one PR)

- One profile drives Pay, RA, Retirement, Budget, Journey and the Toolbox.
- `/start` is the guided setup; `/profile` edits any section.
- Page edits are what-ifs: a bar says so and "Back to my figures" resets.
- The Plan Builder is unchanged; Task 12 replaces it with the action plan.

## Task 8: projection accuracy (done)

- Yearly fees in RA, Retirement, Journey and TFSA vs taxable.
- Tax brackets, rebates and medical credits rise with inflation in later years (profile setting).
- Return scenarios 2 points either side: a band on the RA chart and a range on Retirement.
- TFSA vs taxable shows today's rand and the penalty for over-contributing.

## Task 8: projection accuracy (done)

- Yearly fees in RA, Retirement, Journey and TFSA vs taxable.
- Tax brackets, rebates and medical credits rise with inflation in later years (profile setting).
- Return scenarios 2 points either side: a band on the RA chart and a range on Retirement.
- TFSA vs taxable shows today's rand and the penalty for over-contributing.

## Task 9: tax accuracy (done)

- Pay shows a "Your full tax year" card: bonus tax, side, rental and interest income, the s6B
  credit and a provisional tax warning.
- Two-pot starts from the profile's savings pot and says when a withdrawal is too large.
- "Retire at 55" is now "Retirement" (the route is still `/retire`).

## Task 10: new tools (done)

- `/toolbox/debt`: avalanche and snowball from the profile's debts, with a PDF.
- `/toolbox/net-worth`: what you own and owe, with a donut and a PDF.
- Home loan shows transfer duty, estimated legal costs and the cash needed up front.

## Tasks 11 and 12: advisor engine, advisor home and action plan (done, one PR)

- Ranked recommendations with rand amounts, a health score and provider fee costs.
- With a profile the dashboard shows this month, health, the next three actions, net worth, goals
  and tax dates. Without one it shows the calculator tiles.
- /plan is the full action plan. The Plan Builder, "Send to" and the "From" chips are gone.

## Task 13: final pass (done)

- Audited all 16 pages at 320, 375, 768 and 1280 px in both themes with a sample profile: no
  overflow, small targets, running animations under reduced motion or page errors. Keyboard focus is
  visible. All 148 contrast pairs pass. Initial bundle 370.71 kB.
- README rewritten for the advisor.

## Open follow-ups

- Delete the unused handoff code in the plan stores and slices.
- Check Pay against a real payslip or the SARS calculator.
- Review provider fees in `products.json`; etfSA's is unverified.
