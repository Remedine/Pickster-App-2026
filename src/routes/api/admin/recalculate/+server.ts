import { requireAdminAuth } from '$lib/server/auth/admin-secret';
import { applyRulePackAndRecalculate } from '$lib/server/scoring/recalculate';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { RulePack } from '$lib/domain/scoring-rules';

/**
 * POST /api/admin/recalculate
 * Body: { poolId, rulesId?, rulesVersion?, rules? }
 * Auth: ADMIN_SECRET / site session is checked loosely — prefer site admin cookie later.
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const secretDenied = requireAdminAuth(request);
	// Allow site-admin session without secret in memory mode
	if (secretDenied && !locals.user?.siteAdmin) {
		return secretDenied;
	}

	let body: {
		poolId?: string;
		rulesId?: string;
		rulesVersion?: number;
		rules?: RulePack;
	};

	try {
		body = (await request.json()) as typeof body;
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	if (!body.poolId) {
		return json({ error: 'poolId is required' }, { status: 400 });
	}

	try {
		const result = await applyRulePackAndRecalculate({
			poolId: body.poolId,
			rulesId: body.rulesId,
			rulesVersion: body.rulesVersion,
			rules: body.rules
		});
		return json({
			ok: true,
			summary: result.summary,
			seasonScores: result.pool.seasonScores,
			rulesSnapshot: {
				id: result.pool.rulesId,
				version: result.pool.rulesVersion,
				label: result.pool.rulesSnapshot.label
			},
			lastRecalculatedAt: result.pool.lastRecalculatedAt
		});
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Recalculate failed';
		const status = message.includes('not found') ? 404 : 400;
		return json({ ok: false, error: message }, { status });
	}
};
