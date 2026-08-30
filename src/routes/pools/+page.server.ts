import { redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');

	const pools = await db.listPoolsForUser(locals.user.id);
	const myRequests = (await db.listPoolRequests()).filter((r) => r.userId === locals.user!.id);

	return {
		pools: await Promise.all(
			pools.map(async (p) => ({
				...p,
				members: await db.listMembers(p.id)
			}))
		),
		myRequests
	};
};
