import type { Handle } from '@sveltejs/kit';
import { readSessionUser } from '$lib/server/auth/session';

export const handle: Handle = async ({ event, resolve }) => {
	event.locals.user = await readSessionUser(event.cookies);
	return resolve(event);
};
