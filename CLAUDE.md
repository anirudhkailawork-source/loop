# Loop

- Every new API route goes through `server/access.ts` for its permission check, and gets a test in `tests/access.mjs`.
- Before finishing: `npm run typecheck`, `node --env-file=.env.local tests/access.mjs`, `node tests/e2e.mjs`.
- Covers are always solid, never blurred.

## Session Logs

Always commit `.claude-logs/` with your changes.
