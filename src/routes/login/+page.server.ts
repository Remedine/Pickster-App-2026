import { fail, redirect } from '@sveltejs/kit';
import { setSessionCookie } from '$lib/server/auth/session';
import { db } from '$lib/server/db';
import type { Actions, PageServerLoad } from './$types';

export const load: PageServerLoad = async ({ locals }) => {
	if (locals.user) redirect(303, '/pools');
	return {};
};

export const actions: Actions = {
	default: async ({ request, cookies }) => {
		const form = await request.formData();
		const email = String(form.get('email') ?? '');
		const password = String(form.get('password') ?? '');

		if (!email || !password) {
			return fail(400, { error: 'Email and password are required', email });
		}

		try {
			const { user, token } = await db.login(email, password);
			setSessionCookie(cookies, token);
			redirect(303, user.siteAdmin ? '/admin' : '/pools');
		} catch (e) {
			// redirect throws — rethrow
			if (e && typeof e === 'object' && 'status' in e && (e as { status: number }).status === 303) {
				throw e;
			}
			return fail(400, {
				error: e instanceof Error ? e.message : 'Login failed',
				email
			});
		}
	}
};
