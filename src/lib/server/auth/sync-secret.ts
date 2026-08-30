import { env } from '$env/dynamic/private';

/**
 * Authorize ESPN sync / cron endpoints.
 * In dev, if ESPN_SYNC_SECRET is unset, allow requests (local bootstrap).
 * Returns a 401 Response when denied; null when allowed.
 */
export function requireSyncAuth(request: Request): Response | null {
	const secret = env.ESPN_SYNC_SECRET;
	if (!secret) {
		if (import.meta.env.DEV) return null;
		return unauthorized('ESPN_SYNC_SECRET is not configured');
	}

	const header = request.headers.get('authorization');
	const bearer = header?.startsWith('Bearer ') ? header.slice(7) : null;
	const query = new URL(request.url).searchParams.get('secret');
	const provided = bearer ?? query;

	if (provided !== secret) {
		return unauthorized('Invalid sync secret');
	}
	return null;
}

function unauthorized(message: string): Response {
	return new Response(JSON.stringify({ error: message }), {
		status: 401,
		headers: { 'content-type': 'application/json' }
	});
}
