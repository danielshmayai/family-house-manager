# Family House Manager

Mobile-first app for family chores, points, rewards and pocket money. Hebrew (RTL) and English.
Next.js App Router, Prisma with SQLite, NextAuth.

## Run locally

Needs Node 22 or later (production runs 24).

```bash
npm install
cp .env.example .env      # then set NEXTAUTH_SECRET
npx prisma migrate deploy
npm run seed              # optional demo data: admin@demo.com / password
npm run dev
```

## Structure

- `app/` holds the pages. The parts of each screen are in `components/<screen>/`.
- `pages/api/` holds the API. Every private route checks the session, role and household (`lib/withAuth.ts`, `lib/apiAuth.ts`).
- `lib/` holds shared rules: points (`rulesEngine.ts`, `points.ts`), money (`money.ts`), dates (`localTime.ts`), images (`images.ts`).
- `prisma/migrations/` changes tables. `data-migrations/` changes rows, once, when the server starts.

Points are never stored as a total. They are the sum of `Event` rows minus what was converted in the wallet or spent on prizes.
Wallet balances are whole agorot in `balanceAgorot`; the API returns them in shekels.

## Tests

```bash
npm test              # unit tests, and API tests against a real SQLite database
npm run lint
npx playwright test   # browser tests, against a running server
```

See [tests/README.md](tests/README.md).

## Production

Every push to `master` runs lint, types, tests and a build, and deploys to Fly.io only if they pass.

**Off-site backup.** The database lives on one Fly volume. Create a bucket once to back it up continuously
with [Litestream](https://litestream.io) (the command sets the bucket name and keys as app secrets and restarts the app):

```bash
fly storage create -a family-house-manager
```

On an empty volume, `start.sh` restores the latest backup before starting. An existing database is never overwritten.
