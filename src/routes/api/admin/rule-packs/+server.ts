import { requireAdminAuth } from '$lib/server/auth/admin-secret';
import {
	cloneRulePack,
	getRegisteredRulePack,
	listRulePacks,
	upsertRulePack
} from '$lib/server/rules/registry';
import { json } from '@sveltejs/kit';
import type { RequestHandler } from './$types';
import type { RulePack } from '$lib/domain/scoring-rules';

/** GET /api/admin/rule-packs — list all registered packs */
export const GET: RequestHandler = async ({ request, locals }) => {
	const denied = requireAdminAuth(request);
	if (denied && !locals.user?.siteAdmin) return denied;
	return json({ packs: listRulePacks() });
};

/**
 * POST /api/admin/rule-packs
 * Create/update a pack (must not overwrite shipped @2026).
 * Body: full RulePack OR { action: "clone", fromId, fromVersion, version, label, overrides? }
 */
export const POST: RequestHandler = async ({ request, locals }) => {
	const denied = requireAdminAuth(request);
	if (denied && !locals.user?.siteAdmin) return denied;

	let body: Record<string, unknown>;
	try {
		body = (await request.json()) as Record<string, unknown>;
	} catch {
		return json({ error: 'Invalid JSON' }, { status: 400 });
	}

	try {
		if (body.action === 'clone') {
			const fromId = String(body.fromId ?? 'pickster-default');
			const fromVersion = Number(body.fromVersion ?? 2026);
			const source = getRegisteredRulePack(fromId, fromVersion);
			if (!source) {
				return json({ error: `Source pack not found: ${fromId}@${fromVersion}` }, { status: 404 });
			}
			const version = Number(body.version ?? source.version + 1);
			const label = String(body.label ?? `${source.label} v${version}`);
			const overrides = (body.overrides ?? {}) as Parameters<typeof cloneRulePack>[1];
			const pack = cloneRulePack(source, { ...overrides, version, label });
			const saved = upsertRulePack(pack);
			return json({ ok: true, pack: saved });
		}

		const pack = body as unknown as RulePack;
		if (!pack.id || pack.version == null || !pack.pickem || !pack.sixPicks) {
			return json({ error: 'Invalid RulePack payload' }, { status: 400 });
		}
		const saved = upsertRulePack(pack);
		return json({ ok: true, pack: saved });
	} catch (err) {
		const message = err instanceof Error ? err.message : 'Save failed';
		return json({ error: message }, { status: 400 });
	}
};
