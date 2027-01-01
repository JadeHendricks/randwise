# Decisions

## Session persistence

- Only what the person changed or was sent is saved. Untouched examples keep following the tax and
  rate data.
- Saved values are treated as untrusted and pass the same sanitisers as typed ones.
- `SESSION_STORAGE` defaults to none and only `app.config.ts` provides the browser's, so specs never
  share saved state.
- Pending "Send to" handoffs are not saved; their values are already in the saved slices.
- "Clear my data" removes both keys and reloads the page, which resets every store in one step.
- "Clear my data" sits in the footer: it is reachable from every page, and the dashboard's dark
  privacy card may not hold buttons.

## Live data helper

- The helper binds to 127.0.0.1 only and has one read-only route.
- The bundled file for a year is the comparison baseline, so a value that moved more than 25% or
  failed a check falls back to it.
- Next year is left out until its brackets are scraped; otherwise it would be this year relabelled.
- A result with nothing fetched is never cached.
- A partly failed result is cached for 6 hours like any other.
- `prestart` still refreshes `rates.json` as before. Specs read `testing/pinned-rates.json`.

## Live data in the app

- A live value never changes a file's status to verified; only a person does that.
- The startup fetch is not awaited, so a slow SARS page never delays the first paint.
- An untouched plan follows new rates. Once any plan figure is edited, that plan keeps all of its
  figures, including the rate assumptions.

## Tax data sources

- `2027.json` is marked `verified` after each field was compared with the official pages and PDFs on
  1 January 2027 (18 of 18 match).
- PDFs are turned into text with `unpdf`, a dev dependency used only by the Node scripts.
- A guide for the wrong year is refused: its individuals' table heading must name the year.
- The earliest RA age rests on one sentence on the SARS lump sum page. The Budget guide does not state it.
- The SARS CGT page is no longer fetched; the guide gives both CGT figures.
- For Task 9: the guide's s6B wording matches the formulas in the plan.

## Design

- The page headline card keeps the `hero` tokens, now a quiet blue tint in place of yellow.
- Dark mode uses borders and lighter layers; card shadows are off.
- Glass and blur are gone; `--rw-color-surface-card` replaces the glass token.

## Financial profile

- Tasks 6 and 7 shipped together: the store alone had no way to be edited.
- Until one section is done, every page keeps its example figures and Pay edits flow to other pages
  as before. After that, page edits stay on their page.
- `SalaryInputsStore.shared` is what other pages follow; `inputs` is what Pay shows.
- The default retirement age in a profile is 65; the Retire page example stays at 55.
- The what-if bar is deferred so the calculator stores stay out of the initial bundle.

## Projection accuracy

- Fees and bracket indexation are on once you have a profile (1% fees, indexation on). Example
  figures before that have neither, so the hand-derived specs still describe them.
- A fee is taken off the return as (1 + r)(1 - fee) - 1.
- Lump sum tables, the retirement cap and UIF are not indexed.
- The scenario band is on the RA chart; Retirement shows the range as text. Journey has no band.
- Spec changes: two more inputs on RA and Retirement (the fee field) and one more legend entry on
  the RA chart (the band).

## Projection accuracy

- Fees and bracket indexation are on once you have a profile (1% fees, indexation on). Example
  figures before that have neither, so the hand-derived specs still describe them.
- A fee is taken off the return as (1 + r)(1 - fee) - 1.
- Lump sum tables, the retirement cap and UIF are not indexed.
- The scenario band is on the RA chart; Retirement shows the range as text. Journey has no band.
- Spec changes: two more inputs on RA and Retirement (the fee field) and one more legend entry on
  the RA chart (the band).

## Tax accuracy

- s6B follows the Budget tax guide wording.
- The interest estimate uses the repo rate on the profile's interest-earning cash.
- The senior age (65) stays a constant: the data file holds the two exemption amounts, not the age.
- A side business makes you provisional once any tax is due; rental and interest only above the
  exemption.
- Living annuity drawdown is still checked against the data-file range by the Retirement estimate,
  which reports it; the slider is not narrowed.
- The two-pot split of the opening RA balance in projections is still treated as vested.

## New tools

- Transfer attorney and bond registration costs are illustrative estimates in
  `core/engine/home-costs.ts`, not tariffs. Get a quote before relying on them.
- Debt interest is a twelfth of the yearly rate each month; account fees are not modelled.

## Advisor

- Tasks 11 and 12 shipped together: the engine had no screen without Task 12.
- Provider fees in assets/data/products.json were checked on 1 January 2027 from provider pages and
  search results quoting their fact sheets. The etfSA fee could not be verified and is marked so.
  Only Nedgroup was verified among bank money market funds.
- The advisor suggests putting half of the spare money into the RA, within the unused deduction.
- The bond rule compares the bond rate with the expected return less tax at 40% inclusion.
- Filing season dates are usual dates; SARS announces them each year.
- The handoff plumbing under "Send to" is still in the stores and slices, now unused by any screen.
  It is safe to delete in a follow-up.
