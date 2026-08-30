# Pickster App 2026

Private NFL pick-pool PWA built with **SvelteKit + Svelte 5** and **PocketBase**. Season data from ESPN’s unofficial NFL API. Email via **Brevo**; web push via VAPID.

## Stack

- SvelteKit 2 / Svelte 5 (runes)
- Auth + pools: **memory DB by default** (`AUTH_MODE=memory`); PocketBase SDK installed for later (`AUTH_MODE=pocketbase`)
- Node adapter (cron / long-running jobs)
- **CSS: BEM + design tokens** (no Tailwind)

### Seed accounts (memory mode)

| Email                  | Password   | Role       |
| ---------------------- | ---------- | ---------- |
| `admin@pickster.local` | `admin123` | Site admin |
| `demo@pickster.local`  | `demo123`  | Member     |

Flow: register/login → **Request a pool** → admin **Approve** on `/admin` → share **invite code** → **Join** → **Make picks** (`/pools/[id]/week/[n]`).

### Pick’em

- Tap home/away on each game; **Save picks**
- Locks **per game at kickoff** (and when live/final)
- Server rejects edits to locked games
- Correct/wrong shown after finals (sync ESPN on `/schedule` first)

### Six Picks

- `/pools/[id]/six` — one team in each RulePack bucket (good / medium / bad × AFC / NFC)
- Persists as `pool.sixPicks` (`{ userId, teamIds }` in slot order)
- Locks when `pool.sixPicksDeadline` is set and that time is reached (pool admin can set it on the same page)
- Buckets come from **prior-year games already in the ESPN memory cache** (`seasonYear - 1`). There is no separate standings table in the repo. Sync that prior season (regular + postseason) on `/schedule` so playoff teams land in **good**. Until those games are cached, each slot lists every team in that conference.

### Standings

- `/pools/[id]/standings` — tabs: Overall · Pick’em · Six Picks · Weeks Won
- Auto-recalculates from real picks + ESPN games (RulePack-driven)
- Golf overall ranking; your row highlighted

## Year-flexible scoring rules

Point values can change season to season. The app keeps that in a **RulePack** (`src/lib/domain/scoring-rules.ts`), not scattered magic numbers.

- Default pack: `pickster-default@2026` (`RULE_PACK_2026`)
- Each pool stores `rulesId` / `rulesVersion` plus a **frozen `rulesSnapshot`**
- Pure scoring engine: `src/lib/domain/scoring-engine.ts` — `f(data, rules) → scores`
- **Admin UI:** `/admin` — clone/edit pack points, apply to a pool, **recalculate** standings from picks + ESPN games

```bash
# Apply pack + rebuild scores
curl -X POST http://localhost:5173/api/admin/recalculate \
  -H "Content-Type: application/json" \
  -d "{\"poolId\":\"demo-pool\",\"rulesId\":\"pickster-default\",\"rulesVersion\":2026}"
```

Auth: `ADMIN_SECRET` (or `ESPN_SYNC_SECRET`); open in local DEV if unset.

**Note:** Demo pool is in-memory until PocketBase. Sync `/schedule` first so recalculate has games; demo picks auto-seed from finals when empty.

## CSS conventions

| Rule       | Detail                                               |
| ---------- | ---------------------------------------------------- |
| **BEM**    | `.block`, `.block__element`, `.block--modifier`      |
| **Tokens** | Semantic CSS variables in `src/styles/tokens.css`    |
| **Base**   | Element resets / typography in `src/styles/base.css` |
| **Blocks** | Shared BEM components in `src/styles/blocks/`        |
| **Entry**  | `src/styles/index.css` → imported from root layout   |

Prefer tokens (`var(--color-primary)`, `var(--space-4)`) over hard-coded values. Component-specific styles may live in a Svelte `<style>` block but still use BEM + tokens.

Examples:

```html
<article class="pick-card pick-card--locked">
	<button type="button" class="pick-card__team pick-card__team--selected">…</button>
</article>
```

```css
.pick-card {
	padding: var(--space-4);
	border: 1px solid var(--color-border);
	border-radius: var(--radius-lg);
}

.pick-card--locked {
	background-color: var(--color-pick-locked-bg);
}
```

Utility exception: `.u-visually-hidden` only (a11y). Avoid other utility-class systems.

## Scripts

```bash
npm run dev
npm run build
npm run check
npm run test
npm run lint
```

## Env

Copy `.env.example` → `.env` and fill values (PocketBase, Brevo, VAPID, cron secret).

## ESPN schedule (Phase 1)

Season data is pulled from ESPN’s unofficial site API and cached **in server memory** (until PocketBase).

```bash
npm run dev
# open /schedule and click "Sync from ESPN"
# or:
curl -X POST http://localhost:5173/api/espn/sync \
  -H "Content-Type: application/json" \
  -d "{\"seasonYear\":2025}"
```

By default a season sync pulls **preseason + regular + postseason** (needed for Six Picks playoff points). Opt out with `"includePreseason": false` / `"includePostseason": false`.

- `GET /api/schedule` — full snapshot
- `GET /api/schedule?week=1&seasonType=2` — one week (`seasonType`: 1=pre, 2=reg, 3=post)
- `POST /api/espn/sync` — full season (pre/reg/post) or `{ "mode": "current" }`
- Auth: `Authorization: Bearer $ESPN_SYNC_SECRET` (optional in local `DEV` if secret unset)

Unit tests use recorded fixtures (no live ESPN in CI):

```bash
npm run test
```
