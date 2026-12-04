# Flexical

A daily word game. Each day hides **one seed word** (8–10 letters). You're given
the **distinct letters** inside it — and you may reuse each letter as often as
you like — so your job is to find as many real words as you can and score as
high as possible. Longer words are worth exponentially more, and the seed word
itself is the jackpot.

Quick to learn, hard to master. Runs in the browser on phone and desktop.
Currently an early prototype.

> Full game design: [`game.md`](./game.md). Implementation plan:
> [`PLAN.md`](./PLAN.md). Orientation for a new contributor (or LLM): the game
> rules, architecture and conventions live in [`context.md`](./context.md).

## How a game works

- A **game** = one calendar date (in the viewer's local timezone), defined by a
  hidden single **seed word** of 8–10 letters chosen deterministically from the
  date.
- **Allowed letters** = the set of *distinct* letters in the seed word. Letters
  may be **reused any number of times** — they're a set of keys, not a finite
  rack.
- A word scores if it is **≥ 4 letters**, uses **only allowed letters**, and is
  in the dictionary.
- **Scoring:** `points(n) = round(n + K^n)`, where `K = L^(1/L)` and `L` is the
  seed length. This makes the seed word score exactly `2L` and longer words worth
  exponentially more.
- **Badges:** ☀ found the seed word; ⭐ found a non-seed word at least as long as
  the seed.
- The server **precomputes how many answers exist per word length**; each
  found-words lane shows `found / total`.
- **Hare & tortoise.** Today's game gives you **one 3-minute timed attempt** — the
  score when the clock runs out is your **hare** score. After it (and on any past
  game) you keep playing untimed for your **tortoise** total. Press **Start** to
  begin and **pause** any time; the timer runs in your browser.
- **A new game arrives at 00:00 IST**, and your found words are **saved
  automatically** as you go (signed-in players only), so you can come back and
  continue any time. Each game has a **Hares / Tortoises** leaderboard; the all-time
  board sums your scores the same way.
- **Revealing** another player's words (from a leaderboard) permanently locks
  that game for you.

## Stack

- **UI:** Preact (class components, no hooks) + `preact-router`, hand-written CSS
- **API:** Hono on a Cloudflare Worker
- **Database:** Cloudflare D1 (SQLite)
- **Auth:** username + password (PBKDF2 via WebCrypto, opaque D1-backed sessions)
- **Build:** Vite + `@cloudflare/vite-plugin` — one deploy serves client + Worker
- **Tests:** Vitest (pure engine logic)

## Project layout

```
index.html                  Vite entry (mounts the SPA)
public/_headers             cache headers (manifest, service worker)
public/manifest.webmanifest web app manifest (installable PWA)
public/sw.js                service worker (offline shell)
wrangler.jsonc              Worker + static assets + D1 config
vite.config.ts              Vite + Cloudflare plugin
vitest.config.ts            Vitest (engine tests only)
game.md / PLAN.md / context.md  docs
scripts/deploy.sh           one-command deploy
src/
  client/                   Preact app (class components)
    app.tsx                 Root: owns Api + Store, resolves session, routing
    api.ts                  Typed fetch client (sends X-TZ-Offset)
    store.ts                observable store (session, route)
    context.ts              AppContext (api + store injection)
    time.ts                 viewer-local date helpers
    components/             Shell, WordStats, MobileDrawer, BadgeIcons, icons
    screens/                GameScreen, ArchiveScreen, LeaderboardScreen,
                            OpponentsScreen, AuthScreen, ProfileScreen, NotFound
    styles.css              responsive styles
  server/                   Cloudflare Worker (Hono)
    index.ts                app wiring + middleware
    time.ts                 viewer-local date from X-TZ-Offset
    games.ts                deterministic game generation + answer counts
    dictionary.ts           loads words.txt (inlined at build; server-only)
    words.txt               38,888 words — never served to the client
    auth/                   password hashing, sessions, middleware
    routes/                 auth, games, leaderboard, words, feedback, define
    db/                     repo.ts (data access) + migrations/
  shared/                   Used by BOTH client and Worker
    types.ts                API/domain types
    password.ts             password policy (shared validation)
    engine/                 pure game logic (see below)
```

## Shared engine (`src/shared/engine/`)

Pure TypeScript, no I/O, no framework — safe on both the client and the Worker.

| File | Responsibility |
|---|---|
| `letters.ts` | `allowedLetters`, `toLetterSet`, `normalizeWord`, `isBuildable` |
| `scoring.ts` | `MIN_WORD_LENGTH`, `computeK`, `pointsForLength`, `scoreWords` |
| `badges.ts` | `computeBadgeWords`, `computeBadges` (☀ sun, ⭐ star) |
| `seeds.ts` | `pickSeed` — deterministic, date-seeded single seed word |
| `validation.ts` | `classifyWords` — server-side word classification |
| `answers.ts` | `countAnswersByLength` — per-length answer counts |
| `dictionary.ts` | `Dictionary` interface + parsers |

## Getting started

```bash
npm install
npm run db:migrate:local     # create local D1 tables (Wrangler uses local SQLite)
npm run dev                  # http://localhost:5173
```

If you change the schema, or pull a change that did, reset the local database:

```bash
npm run db:reset:local       # wipe + recreate local D1 tables
```

### Scripts

| Script | What it does |
|---|---|
| `npm run dev` | Vite dev server; the Worker runs in workerd |
| `npm run build` | Emits `dist/client` (SPA) + `dist/flexical` (Worker) |
| `npm run preview` | Build, then preview the built Worker locally |
| `npm run deploy` | Build + migrate + deploy (see Deployment) |
| `npm run typecheck` | `tsc` across client, worker and config |
| `npm test` | Vitest (engine contract tests) |
| `npm run db:migrate:local` / `:remote` | Apply D1 migrations |
| `npm run db:reset:games:local` / `:remote` | Clear games/plays/reveals (keeps accounts) |
| `npm run db:reset:local` | Wipe + recreate the local database |
| `npm run cf-typegen` | `wrangler types` (regenerate binding types) |

## Auth

Username + password only (no email, so no password reset by design).

- `POST /api/auth/register` `{ username, password }`
- `POST /api/auth/login` `{ username, password }`
- `POST /api/auth/logout`
- `GET  /api/auth/me`

Password policy: **≥ 6 characters, including a letter and a number** (symbols
allowed). Passwords are hashed with PBKDF2-SHA256 (100k iterations, random
per-user salt); only the salt/hash/iterations are stored. Sessions are random ids
stored in D1 and delivered as an `httpOnly`, `SameSite=Lax` cookie
(`fx_session`; `Secure` over HTTPS).

## API

All requests may send `X-TZ-Offset` (minutes) so the server can pick the viewer's
local day.

| Method | Path | Notes |
|---|---|---|
| GET | `/api/health` | liveness |
| GET | `/api/games/today` | `{ game, me }` |
| GET | `/api/games/:id` | `{ game, me }` |
| POST | `/api/games/:id/words` | `{ words, hareCount? }` → validate + marks; auto-saves when signed in |
| GET | `/api/games/:id/leaderboard?board=` | `{ game, top (10), me }`; `board=hares\|tortoises` |
| POST | `/api/games/:id/peek/:username` | that player's words (locks the game only when `REVEAL_LOCKS`) |
| GET | `/api/leaderboard/alltime?sort=&board=` | totals: `sort=points\|games\|avg`, `board=hares\|tortoises` |
| GET | `/api/users` | usernames (opponents autocomplete) |
| GET | `/api/users/:username/scores` | every daily score for a player |

`me` on the game endpoints is `{ played, revealed, locked, score, bestScore,
words, badges, badgeWords }` or `null` for anonymous visitors. `words` keeps the
order they were found. Game dates are restricted to `2026-01-01` → today
(`MIN_GAME_DATE`); anything else is `400`.

**Peek locking is currently disabled** (`REVEAL_LOCKS = false` in
`src/server/config.ts`): peeking returns the words but records no lock. Enable it
(starting from a fresh database) before going public.

## Data model (`src/server/db/migrations/`)

- **users** — id, username, username_lower (unique), salt, hash, iterations, created_at
- **sessions** — id, user_id, created_at, expires_at
- **games** — id/date, seed_a, seed_b (empty for single-seed games), letters,
  longest/shortest seed length, answer_counts_json, created_at
- **plays** — (user_id, game_id) PK, words_json (the found words, in order),
  score, words_found, hare_count / hare_score / hare_played (the timed attempt),
  duration_ms (unused, kept for legacy), finished_at
- **reveals** — (user_id, game_id) PK, revealed_at

Migrations are applied with `wrangler d1 migrations apply` (tracked in
`d1_migrations`), so new columns can be added without wiping data.

## Deployment

One command does everything:

```bash
npm run deploy
```

`scripts/deploy.sh` is idempotent:

- **First run:** authenticates (`wrangler login` opens a browser), creates the
  `flexical` D1 database, writes its id into `wrangler.jsonc`, applies the
  migrations, builds and deploys.
- **Every later run (after code changes):** applies any new migrations, rebuilds
  and redeploys. Nothing to copy or configure by hand.
- In CI, set `CLOUDFLARE_API_TOKEN` (and `CLOUDFLARE_ACCOUNT_ID`) to skip login.

It prints the shareable link: `https://flexical.<your-subdomain>.workers.dev`
(add a custom domain later — still free). One Worker serves both the SPA and the
API, so there is no CORS to configure.

Free-tier fit: Workers requests (100k/day), Static Assets (unmetered), D1
(5 GB, 5M reads/day, 100k writes/day). The Worker bundle is ~150 kB gzipped,
including the inlined dictionary.

## Notes

- **No timer, no races.** The game is an untimed "find them all" puzzle; race
  mode and the get-ready countdown were removed. There is no single-shot
  submission — a game stays open and your words auto-save as you find them.
- **Single seed, two badges.** A game is built from one seed word; the badges are
  ☀ **Sun** (found the seed) and ⭐ **Star** (a non-seed word at least as long as
  the seed). See `src/shared/engine/badges.ts`.
- The dictionary (`src/server/words.txt`) is filtered to 4+ letter, purely
  alphabetical words. It is inlined into the Worker only — it is **never served
  to the client**, so the full list can't be downloaded or casually read. The
  client sends each word to the server to be checked.
- The server is always the source of truth for scores; the client only does the
  cheap local checks (length, allowed letters, duplicates) for instant feedback.
