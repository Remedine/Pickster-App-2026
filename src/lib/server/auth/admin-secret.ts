import { env } from '$env/dynamic/private';

/**
 * Site admin gate (RulePack editor, recalc, pool approvals later).
 * DEV: open if ADMIN_SECRET unset. Prod: require Bearer or ?secret=.
 */
export function requireAdminAuth(request: Request): Response | null {
	const secret = env.ADMIN_SECRET ?? env.ESPN_SYNC_SECRET;
	if (!secret) {
		if (import.meta.env.DEV) return null;
		return unauthorized('ADMIN_SECRET is not configured');
	}

	const header = request.headers.get('authorization');
	const bearer = header?.startsWith('Bearer ') ? header.slice(7) : null;
	const query = new URL(request.url).searchParams.get('secret');
	const provided = bearer ?? query;

	if (provided !== secret) {
		return unauthorized('Invalid admin secret');
	}
	return null;
}

function unauthorized(message: string): Response {
	return new Response(JSON.stringify({ error: message }), {
		status: 401,
		headers: { 'content-type': 'application/json' }
	});
}
