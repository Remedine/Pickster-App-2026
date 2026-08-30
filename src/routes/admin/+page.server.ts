import { redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import { listRulePacks } from '$lib/server/rules/registry';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	// Prefer site-admin login; still allow unauthenticated page for secret-based API tooling note
	if (locals.user && !locals.user.siteAdmin) {
		redirect(303, '/pools');
	}

	const packs = listRulePacks();
	const allPools = await db.listAllPools();
	const pools = await Promise.all(
		allPools.map(async (p) => ({
			id: p.id,
			name: p.name,
			seasonYear: p.seasonYear,
			rulesId: p.rulesId,
			rulesVersion: p.rulesVersion,
			rulesLabel: p.rulesSnapshot.label,
			memberCount: (await db.listMembers(p.id)).length,
			lastRecalculatedAt: p.lastRecalculatedAt,
			members: await db.listMembers(p.id),
			seasonScores: p.seasonScores,
			sixPicksPoints: p.rulesSnapshot.sixPicks.points,
			pickemPoints: p.rulesSnapshot.pickem.pointsPerCorrect
		}))
	);

	const pendingRequests = await db.listPoolRequests('pending');

	return {
		packs,
		pools,
		pendingRequests,
		user: locals.user
	};
};
