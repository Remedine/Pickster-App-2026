import { requireAdminAuth } from '$lib/server/auth/admin-secret';
import { db } from '$lib/server/db';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** GET /api/admin/pools — all pools + pending requests for site admin */
export const GET: RequestHandler = async ({ request, locals }) => {
	const secretDenied = requireAdminAuth(request);
	if (secretDenied && !locals.user?.siteAdmin) return secretDenied;

	const pools = await db.listAllPools();
	const detailed = await Promise.all(
		pools.map(async (p) => ({
			id: p.id,
			name: p.name,
			seasonYear: p.seasonYear,
			rulesId: p.rulesId,
			rulesVersion: p.rulesVersion,
			memberCount: (await db.listMembers(p.id)).length,
			lastRecalculatedAt: p.lastRecalculatedAt,
			seasonScores: p.seasonScores,
			members: await db.listMembers(p.id)
		}))
	);

	const pendingRequests = await db.listPoolRequests('pending');

	return json({ pools: detailed, pendingRequests });
};
