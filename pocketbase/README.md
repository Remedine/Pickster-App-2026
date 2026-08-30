# PocketBase (Phase 2 target backend)

The app currently defaults to **`AUTH_MODE=memory`** so auth and pools work without an external process.

To run real PocketBase later:

1. Download PocketBase from https://pocketbase.io/docs/
2. Run `./pocketbase serve` (or Windows `.exe`)
3. Create collections matching the app domain (see schema sketch below)
4. Set env:

```env
AUTH_MODE=pocketbase
PUBLIC_POCKETBASE_URL=http://127.0.0.1:8090
```

## Collections sketch

| Collection | Fields |
|------------|--------|
| `users` (auth) | email, name, siteAdmin (bool) |
| `pool_requests` | user, name, seasonYear, status, pool |
| `pools` | name, seasonYear, inviteCode, admin, rulesId, rulesVersion, rulesSnapshot (json), … |
| `pool_members` | pool, user, displayName, role |
| `picks` | pool, user, game, pickedTeamId |
| `six_picks` | pool, user, team ids |

Wire `src/lib/server/db/pocketbase.ts` and switch `getBackend()` when ready. Memory API in `memory.ts` is the contract to mirror.
