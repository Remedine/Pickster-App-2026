import { error, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { defaultPickemWeek } from '$lib/server/picks/week-context';
import { recalculatePoolScores } from '$lib/server/scoring/recalculate';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) redirect(303, '/login');

	let pool = await db.getPool(params.id);
	if (!pool) error(404, 'Pool not found');

	const isMember = await db.isMember(pool.id, locals.user.id);
	if (!isMember && !locals.user.siteAdmin) error(403, 'Not a member of this pool');

	// Refresh scores when opening pool home (real picks only)
	try {
		const { pool: scored } = await recalculatePoolScores({
			poolId: pool.id,
			seedEmptyPicks: false
		});
		pool = scored;
	} catch {
		// keep cached scores if recalc fails
	}

	const members = await db.listMembers(pool.id);
	const me = members.find((m) => m.userId === locals.user!.id);
	const week = defaultPickemWeek({
		seasonYear: pool.seasonYear,
		rules: pool.rulesSnapshot
	});

	const nameByUser = new Map(members.map((m) => [m.userId, m.displayName]));
	const seasonScores = [...pool.seasonScores]
		.sort((a, b) => a.overallPlace - b.overallPlace || b.pickemTotal - a.pickemTotal)
		.map((s) => ({
			...s,
			displayName: nameByUser.get(s.userId) ?? s.userId,
			isYou: s.userId === locals.user!.id
		}));

	return {
		pool: {
			id: pool.id,
			name: pool.name,
			seasonYear: pool.seasonYear,
			inviteCode: me?.role === 'admin' || locals.user.siteAdmin ? pool.inviteCode : null,
			rulesId: pool.rulesId,
			rulesVersion: pool.rulesVersion,
			rulesLabel: pool.rulesSnapshot.label,
			lastRecalculatedAt: pool.lastRecalculatedAt,
			seasonScores
		},
		members,
		myRole: me?.role ?? null,
		pickemHref: `/pools/${pool.id}/week/${week.week}?seasonType=${week.seasonType}`,
		sixPicksHref: `/pools/${pool.id}/six`,
		standingsHref: `/pools/${pool.id}/standings`
	};
};
