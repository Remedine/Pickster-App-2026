import { error, redirect } from '@sveltejs/kit';
import { nflTeamById } from '$lib/domain/nfl-teams';
import { db } from '$lib/server/db';
import { recalculatePoolScores } from '$lib/server/scoring/recalculate';
import type { PageServerLoad } from './$types';

export type StandingsTab = 'overall' | 'pickem' | 'sixPicks' | 'weeksWon';

export const load: PageServerLoad = async ({ locals, params, url }) => {
	if (!locals.user) redirect(303, '/login');

	const pool = await db.getPool(params.id);
	if (!pool) error(404, 'Pool not found');

	const isMember = await db.isMember(pool.id, locals.user.id);
	if (!isMember && !locals.user.siteAdmin) error(403, 'Not a member of this pool');

	// Always re-score from current picks + ESPN cache (no fake seed)
	const { pool: scored, summary } = await recalculatePoolScores({
		poolId: pool.id,
		seedEmptyPicks: false
	});

	const members = await db.listMembers(pool.id);
	const nameByUser = new Map(members.map((m) => [m.userId, m.displayName]));

	const tabParam = url.searchParams.get('tab') ?? 'overall';
	const tab: StandingsTab =
		tabParam === 'pickem' || tabParam === 'sixPicks' || tabParam === 'weeksWon'
			? tabParam
			: 'overall';

	const rows = scored.seasonScores.map((s) => ({
		...s,
		displayName: nameByUser.get(s.userId) ?? s.userId,
		isYou: s.userId === locals.user!.id
	}));

	const sorted = sortForTab(rows, tab);

	// Weeks won breakdown: weeks where someone earned the award
	const weekWins = scored.weekResults
		.filter((w) => w.weekWonPoints > 0)
		.reduce(
			(acc, w) => {
				const key = `${w.seasonType}-${w.week}`;
				if (!acc[key]) {
					acc[key] = {
						seasonType: w.seasonType,
						week: w.week,
						winners: [] as { userId: string; displayName: string; correctCount: number }[]
					};
				}
				acc[key].winners.push({
					userId: w.userId,
					displayName: nameByUser.get(w.userId) ?? w.userId,
					correctCount: w.correctCount
				});
				return acc;
			},
			{} as Record<
				string,
				{
					seasonType: number;
					week: number;
					winners: { userId: string; displayName: string; correctCount: number }[];
				}
			>
		);

	const weekWinList = Object.values(weekWins).sort(
		(a, b) => a.seasonType - b.seasonType || a.week - b.week
	);

	const sixCards = scored.sixPicks.map((sel) => ({
		userId: sel.userId,
		displayName: nameByUser.get(sel.userId) ?? sel.userId,
		isYou: sel.userId === locals.user!.id,
		teams: sel.teamIds.map((id) => {
			const info = nflTeamById(id);
			return { id, abbr: info?.abbr ?? id };
		})
	}));

	return {
		pool: {
			id: scored.id,
			name: scored.name,
			seasonYear: scored.seasonYear,
			rulesLabel: scored.rulesSnapshot.label,
			rulesKey: `${scored.rulesId}@${scored.rulesVersion}`,
			lastRecalculatedAt: scored.lastRecalculatedAt
		},
		tab,
		rows: sorted,
		weekWinList,
		sixCards,
		sixPicksHref: `/pools/${scored.id}/six`,
		summary,
		viewerId: locals.user.id
	};
};

function sortForTab<
	T extends {
		overallPlace: number;
		pickemTotal: number;
		sixPicksTotal: number;
		weeksWonTotal: number;
		overallRankPoints: number;
		userId: string;
	}
>(rows: T[], tab: StandingsTab): T[] {
	const copy = [...rows];
	switch (tab) {
		case 'pickem':
			return copy.sort((a, b) => b.pickemTotal - a.pickemTotal || a.userId.localeCompare(b.userId));
		case 'sixPicks':
			return copy.sort(
				(a, b) => b.sixPicksTotal - a.sixPicksTotal || a.userId.localeCompare(b.userId)
			);
		case 'weeksWon':
			return copy.sort(
				(a, b) => b.weeksWonTotal - a.weeksWonTotal || a.userId.localeCompare(b.userId)
			);
		default:
			return copy.sort(
				(a, b) =>
					a.overallPlace - b.overallPlace ||
					b.pickemTotal - a.pickemTotal ||
					a.userId.localeCompare(b.userId)
			);
	}
}
