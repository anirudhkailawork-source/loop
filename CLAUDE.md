# Loop

- Every new API route goes through `server/access.ts` for its permission check, and gets a test in `tests/access.mjs`.
- Routes live in `server/routes/`, one file per subject. What the API sends is typed in `lib/types.ts`; `any` is not allowed.
- Before finishing: `npm run check`, `npm run test:access`, `npm run test:browser`.
- Covers are always solid, never blurred.

## Session Logs

Always commit `.claude-logs/` with your changes.
