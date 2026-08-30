import { requireSyncAuth } from '$lib/server/auth/sync-secret';
import { syncCurrentWeek, syncNflSeason } from '$lib/server/espn';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/**
 * POST /api/espn/sync
 * Body JSON (optional):
 * {
 *   "mode": "season" | "current",
 *   "seasonYear": 2026,
 *   "weeks": [1,2],
 *   "includePreseason": true,   // default true
 *   "includePostseason": true   // default true (needed for Six Picks playoffs)
 * }
 *
 * Auth: Authorization: Bearer <ESPN_SYNC_SECRET>  (or ?secret= in query)
 */
export const POST: RequestHandler = async ({ request }) => {
	const denied = requireSyncAuth(request);
	if (denied) return denied;

	let body: {
		mode?: 'season' | 'current';
		seasonYear?: number;
		weeks?: number[];
		includePreseason?: boolean;
		includePostseason?: boolean;
	} = {};

	try {
		if (request.headers.get('content-type')?.includes('application/json')) {
			body = (await request.json()) as typeof body;
		}
	} catch {
		// empty body is fine
	}

	const mode = body.mode ?? 'season';

	try {
		if (mode === 'current') {
			const result = await syncCurrentWeek({ seasonYear: body.seasonYear });
			return json({ ok: true, mode, result });
		}

		// Defaults: pre + post on (handled inside syncNflSeason when undefined)
		const result = await syncNflSeason({
			seasonYear: body.seasonYear,
			weeks: body.weeks,
			includePreseason: body.includePreseason,
			includePostseason: body.includePostseason
		});
		return json({ ok: true, mode, result });
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Sync failed';
		return json({ ok: false, error: message }, { status: 502 });
	}
};
