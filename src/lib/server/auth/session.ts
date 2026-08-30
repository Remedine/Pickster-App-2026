import { redirect, type Cookies } from '@sveltejs/kit';
import { db } from '$lib/server/db';
import type { SessionUser } from '$lib/server/db/types';

export const SESSION_COOKIE = 'pickster_session';

const cookieOpts = {
	path: '/',
	httpOnly: true,
	sameSite: 'lax' as const,
	secure: false, // set true behind HTTPS in production
	maxAge: 60 * 60 * 24 * 30
};

export async function readSessionUser(cookies: Cookies): Promise<SessionUser | null> {
	const token = cookies.get(SESSION_COOKIE);
	return db.userFromToken(token);
}

export function setSessionCookie(cookies: Cookies, token: string) {
	cookies.set(SESSION_COOKIE, token, cookieOpts);
}

export function clearSessionCookie(cookies: Cookies) {
	cookies.delete(SESSION_COOKIE, { path: '/' });
}

export async function requireUser(cookies: Cookies): Promise<SessionUser> {
	const user = await readSessionUser(cookies);
	if (!user) {
		redirect(303, '/login');
	}
	return user;
}

export async function requireSiteAdmin(cookies: Cookies): Promise<SessionUser> {
	const user = await requireUser(cookies);
	if (!user.siteAdmin) {
		redirect(303, '/pools');
	}
	return user;
}
