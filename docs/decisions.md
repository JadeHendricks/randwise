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
