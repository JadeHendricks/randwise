# Progress: Randwise financial advisor

## Task 1: session persistence, theme and `check` script (done)

- Figures and theme survive a reload and go when the tab closes. **Clear my data** is in the footer.
- `npm run check` runs lint, the app tests and the script tests.
- Fixed the dark-theme focus ring on the yellow hero card.

### Open issues

- Many app specs expect the values in the committed `src/assets/data/rates.json`. `npm start` can
  refresh that file, and 35 tests then fail until the change is reverted. Fix before Task 2 or 3 by
  giving those specs fixed test data.

## Next

Task 2: local live data helper (`GET /api/live-data`).
