import { error, fail, redirect } from '@sveltejs/kit';
import type { SeasonType } from '$lib/domain/nfl';
import { countCorrectPicks } from '$lib/domain/picks';
import { db } from '$lib/server/db';
import { buildPickGameViews, resolveWeekGames } from '$lib/server/picks/week-context';
import { savePoolPicks } from '$lib/server/picks/save-picks';
import { recalculatePoolScores } from '$lib/server/scoring/recalculate';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	if (!locals.user) redirect(303, '/login');

	const pool = await db.getPool(params.id);
	if (!pool) error(404, 'Pool not found');

	const isMember = await db.isMember(pool.id, locals.user.id);
	if (!isMember && !locals.user.siteAdmin) error(403, 'Not a member of this pool');

	const seasonType = Number(url.searchParams.get('seasonType') ?? '2') as SeasonType;
	const week = Number(params.week);
	if (!Number.isFinite(week) || week < 1) error(400, 'Invalid week');

	const { games, weeks } = resolveWeekGames({
		seasonYear: pool.seasonYear,
		seasonType: seasonType === 1 || seasonType === 3 ? seasonType : 2,
		week,
		rules: pool.rulesSnapshot
	});

	const myPicks = pool.picks.filter((p) => p.userId === locals.user!.id);
	const pickMap = new Map(myPicks.map((p) => [p.gameId, p.pickedTeamId]));
	const gameViews = buildPickGameViews(games, pickMap);
	const summary = countCorrectPicks(locals.user.id, pool.picks, games);

	const openCount = gameViews.filter((g) => !g.locked).length;
	const pickedOpen = gameViews.filter((g) => !g.locked && g.myPickTeamId).length;

	return {
		pool: {
			id: pool.id,
			name: pool.name,
			seasonYear: pool.seasonYear,
			rulesLabel: pool.rulesSnapshot.label,
			pointsPerCorrect: pool.rulesSnapshot.pickem.pointsPerCorrect
		},
		week,
		seasonType: seasonType === 1 || seasonType === 3 ? seasonType : 2,
		weeks: weeks.length
			? weeks
			: Array.from({ length: 18 }, (_, i) => ({
					seasonYear: pool.seasonYear,
					seasonType: 2 as SeasonType,
					week: i + 1,
					label: `Week ${i + 1}`,
					start: '',
					end: ''
				})),
		games: gameViews,
		summary,
		progress: { openCount, pickedOpen },
		syncedHint: games.length === 0
	};
};

export const actions: Actions = {
	save: async ({ request, locals, params, url }) => {
		if (!locals.user) redirect(303, '/login');

		const pool = await db.getPool(params.id);
		if (!pool) return fail(404, { error: 'Pool not found' });

		const isMember = await db.isMember(pool.id, locals.user.id);
		if (!isMember) return fail(403, { error: 'Not a member' });

		const seasonType = Number(url.searchParams.get('seasonType') ?? '2') as SeasonType;
		const week = Number(params.week);
		const { games } = resolveWeekGames({
			seasonYear: pool.seasonYear,
			seasonType: seasonType === 1 || seasonType === 3 ? seasonType : 2,
			week,
			rules: pool.rulesSnapshot
		});

		const form = await request.formData();
		const submissions = games.map((g) => ({
			gameId: g.id,
			pickedTeamId: String(form.get(`pick_${g.id}`) ?? '')
		}));

		try {
			const result = await savePoolPicks({
				poolId: pool.id,
				userId: locals.user.id,
				games,
				submissions
			});

			// Keep season boards in sync after pick changes
			try {
				await recalculatePoolScores({ poolId: pool.id, seedEmptyPicks: false });
			} catch {
				// picks still saved
			}

			return {
				success: true,
				saved: result.saved,
				rejected: result.rejected
			};
		} catch (e) {
			return fail(400, {
				error: e instanceof Error ? e.message : 'Could not save picks'
			});
		}
	}
};
