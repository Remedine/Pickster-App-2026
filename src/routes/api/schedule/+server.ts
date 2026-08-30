import { getSeasonSnapshot } from '$lib/server/espn';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** GET /api/schedule — in-memory season snapshot (Phase 1; PocketBase later). */
export const GET: RequestHandler = async ({ url }) => {
	const snap = getSeasonSnapshot();
	const weekParam = url.searchParams.get('week');
	const seasonTypeParam = url.searchParams.get('seasonType');

	if (weekParam) {
		const week = Number(weekParam);
		const seasonType = seasonTypeParam ? Number(seasonTypeParam) : 2;
		const games = snap.games.filter(
			(g) =>
				g.week === week &&
				g.seasonType === seasonType &&
				(snap.seasonYear === 0 || g.seasonYear === snap.seasonYear)
		);
		return json({
			seasonYear: snap.seasonYear,
			syncedAt: snap.syncedAt,
			week,
			seasonType,
			games,
			teams: snap.teams
		});
	}

	return json(snap);
};
