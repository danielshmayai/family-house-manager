# Tests

| Where | What | Run |
|---|---|---|
| `tests/unit/` | Handlers and helpers with a mocked Prisma client | `npm test` |
| `tests/integration/` | Real API handlers against a throwaway SQLite database built from the migrations | `npm test` |
| `tests/ui*.test.js` | Playwright scripts against a running dev server | `node tests/ui_smoke.test.js` |

`tests/integration/access.test.ts` walks every file under `pages/api` and fails if an endpoint answers
without a session. A new public endpoint has to be added to the list at the top of that file on purpose.
