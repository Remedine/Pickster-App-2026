import { requireAdminAuth } from '$lib/server/auth/admin-secret';
import { db } from '$lib/server/db';
import { RULE_PACK_2026 } from '$lib/domain/scoring-rules';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';

/** GET pending pool requests */
export const GET: RequestHandler = async ({ request, locals }) => {
	const secretDenied = requireAdminAuth(request);
	if (secretDenied && !locals.user?.siteAdmin) return secretDenied;
	return json({ requests: await db.listPoolRequests() });
};

/**
 * POST { requestId, decision: "approved" | "denied" }
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const secretDenied = requireAdminAuth(request);
	if (secretDenied && !locals.user?.siteAdmin) return secretDenied;

	let body: { requestId?: string; decision?: 'approved' | 'denied' };
	try {
		body = (await request.json()) as typeof body;
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	if (!body.requestId || !body.decision) {
		return json({ error: 'requestId and decision are required' }, { status: 400 });
	}

	try {
		const result = await db.resolvePoolRequest(
			body.requestId,
			body.decision,
			RULE_PACK_2026
		);
		return json({ ok: true, ...result });
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Failed';
		return json({ error: message }, { status: 400 });
	}
};
