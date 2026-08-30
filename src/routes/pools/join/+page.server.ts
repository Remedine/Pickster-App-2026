import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals, url }) => {
	if (!locals.user) redirect(303, '/login');
	return { code: url.searchParams.get('code') ?? '' };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login');
		const form = await request.formData();
		const code = String(form.get('code') ?? '').trim();
		const displayName = String(form.get('displayName') ?? '').trim();

		if (!code) return fail(400, { error: 'Invite code is required', code });

		const pool = await db.getPoolByInvite(code);
		if (!pool) return fail(404, { error: 'Invalid invite code', code });

		await db.joinPool({
			poolId: pool.id,
			user: locals.user,
			displayName: displayName || undefined
		});
		redirect(303, `/pools/${pool.id}`);
	}
};
