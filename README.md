# Thresh

Shows how your marketing could turn out before you pay for it, keeps every test small, and tells you when to stop. For local businesses, online shops, software, Steam games and mobile apps.

Most marketing tools help you make more marketing. Thresh helps you decide which marketing deserves money.

## What it does

| Screen | Job |
| --- | --- |
| Today | The one thing to do next, and why |
| Forecast | 50 equally likely results for each paid option, from your numbers or published ones |
| Bets | Small tests with a limit agreed up front, and a verdict: scale, keep running, stop, or unclear |
| Studio | Ads, store pages, emails and posts written to each platform's limits, with risky claims flagged |
| Ask | Questions answered from your own numbers and bets (needs AI switched on) |
| Launch plan | Works back from your date, including Steam sales and Next Fest |
| Links, Compare two, Report | Tagged links with QR codes, A/B results, and a page to print or send |

## Run it

Needs Node 22.18 or later.

```bash
npm install
npm run dev
```

Open http://localhost:3000. No keys or database needed. See [docs/deploy.md](docs/deploy.md) to put it online and add accounts or AI.

## Check it

```bash
npm run check   # lint, types, unit tests, build
npm run e2e     # browser tests, after a build
```

To include the account tests, give them a throwaway Postgres database:

```bash
DATABASE_URL=postgres://... npm run db:setup
TEST_DATABASE_URL=postgres://... npm run e2e
```

## How the code is laid out

- `src/lib/engine`: forecasting, verdicts and planning. Plain functions with no interface code.
- `src/lib/data`: benchmarks and their sources. Every figure points at a source.
- `src/lib/store.ts`, `sync.ts`, `merge.ts`: saved work in the browser, and keeping it in step with an account.
- `src/server`: accounts, database, AI and rate limits.
- `src/components/site/film-scene.ts`, `film.tsx`: the opening film. Every position is worked out from the scroll alone, so it also runs backwards.
- `src/app/globals.css`: colours, type and layout. `tools/grain` makes the pictures.
- `src/app/(site)`: public pages. `src/app/app`: the app itself.
- `tests/unit/simulate.ts`: the simulator behind the error rates on "How it decides". If the verdict rule changes, those tests fail until the published rates are updated.

## Updating the figures

- Benchmarks: `src/lib/data/industries.ts` and `sources.ts`. WordStream publishes new tables each spring and autumn.
- Steam dates: `STEAM_EVENTS` in `src/lib/engine/launch.ts`, from the Steamworks documentation.
- Platform text limits: `src/lib/studio/formats.ts`.
