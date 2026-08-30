import { fail, redirect } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (!locals.user) redirect(303, '/login');
	return { defaultYear: new Date().getFullYear() };
};

export const actions: Actions = {
	default: async ({ request, locals }) => {
		if (!locals.user) redirect(303, '/login');
		const form = await request.formData();
		const name = String(form.get('name') ?? '').trim();
		const seasonYear = Number(form.get('seasonYear') ?? new Date().getFullYear());

		if (!name) return fail(400, { error: 'Pool name is required', name, seasonYear });
		if (!Number.isFinite(seasonYear) || seasonYear < 2000) {
			return fail(400, { error: 'Invalid season year', name, seasonYear });
		}

		await db.createPoolRequest({
			user: locals.user,
			name,
			seasonYear
		});
		redirect(303, '/pools');
	}
};
