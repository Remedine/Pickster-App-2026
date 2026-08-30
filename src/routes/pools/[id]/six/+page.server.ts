import { error, fail, redirect } from '@sveltejs/kit';
import { NFL_TEAMS, nflTeamById, nflTeamLogoUrl } from '$lib/domain/nfl-teams';
import {
	classifyPriorYearBuckets,
	isSixPicksLocked,
	parseDeadlineInput,
	selectionForUser,
	sixPickSlots,
	type SixPickSlot
} from '$lib/domain/six-picks';
import { db } from '$lib/server/db';
import { getSeasonSnapshot } from '$lib/server/espn/store';
import { savePoolSixPicks } from '$lib/server/picks/save-six-picks';
import { recalculatePoolScores } from '$lib/server/scoring/recalculate';
import type { Actions, PageServerLoad } from './$types';

export type SixPickTeamView = {
	id: string;
	abbr: string;
	name: string;
	logoUrl: string;
};

export type SixPickSlotView = SixPickSlot & {
	teams: SixPickTeamView[];
	selectedTeamId: string | null;
};

export const load: PageServerLoad = async ({ locals, params }) => {
	if (!locals.user) redirect(303, '/login');

	const pool = await db.getPool(params.id);
	if (!pool) error(404, 'Pool not found');

	const isMember = await db.isMember(pool.id, locals.user.id);
	if (!isMember && !locals.user.siteAdmin) error(403, 'Not a member of this pool');

	const members = await db.listMembers(pool.id);
	const me = members.find((m) => m.userId === locals.user!.id);
	const locked = isSixPicksLocked(pool.sixPicksDeadline);
	const snap = getSeasonSnapshot();
	const classification = classifyPriorYearBuckets({
		rules: pool.rulesSnapshot,
		seasonYear: pool.seasonYear,
		games: snap.games,
		teams: NFL_TEAMS
	});

	const mine = selectionForUser(pool.sixPicks, locals.user.id);
	const slots = sixPickSlots(pool.rulesSnapshot);
	const logoOverride = new Map(snap.teams.map((t) => [t.id, t.logoUrl]));

	const slotViews: SixPickSlotView[] = slots.map((slot, i) => {
		const teams = (classification.allowedBySlot[slot.key] ?? [])
			.map((id) => {
				const info = nflTeamById(id);
				if (!info) return null;
				const espn = snap.teams.find((t) => t.id === id);
				return {
					id,
					abbr: espn?.abbr ?? info.abbr,
					name: espn?.name ?? info.name,
					logoUrl: logoOverride.get(id) ?? nflTeamLogoUrl(info.abbr)
				};
			})
			.filter((t): t is SixPickTeamView => t != null)
			.sort((a, b) => a.abbr.localeCompare(b.abbr));

		return {
			...slot,
			teams,
			selectedTeamId: mine[i] && mine[i].length > 0 ? mine[i] : null
		};
	});

	const nameByUser = new Map(members.map((m) => [m.userId, m.displayName]));
	const cards = pool.sixPicks.map((sel) => ({
		userId: sel.userId,
		displayName: nameByUser.get(sel.userId) ?? sel.userId,
		isYou: sel.userId === locals.user!.id,
		teams: sel.teamIds.map((id) => {
			const info = nflTeamById(id);
			return { id, abbr: info?.abbr ?? id, name: info?.name ?? id };
		})
	}));

	return {
		pool: {
			id: pool.id,
			name: pool.name,
			seasonYear: pool.seasonYear,
			rulesLabel: pool.rulesSnapshot.label,
			sixPicksDeadline: pool.sixPicksDeadline,
			memberCount: members.length,
			setCount: pool.sixPicks.length
		},
		slots: slotViews,
		cards,
		locked,
		canEdit: Boolean(me) && !locked,
		isAdmin: me?.role === 'admin' || locals.user.siteAdmin,
		classification: {
			priorYear: classification.priorYear,
			classified: classification.classified,
			playoffData: classification.playoffData,
			recordData: classification.recordData,
			fallback: classification.fallbackSlots.length > 0
		},
		standingsHref: `/pools/${pool.id}/standings?tab=sixPicks`
	};
};

export const actions: Actions = {
	save: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, '/login');

		const pool = await db.getPool(params.id);
		if (!pool) return fail(404, { error: 'Pool not found' });

		const isMember = await db.isMember(pool.id, locals.user.id);
		if (!isMember) return fail(403, { error: 'Not a member' });

		const form = await request.formData();
		const slots = sixPickSlots(pool.rulesSnapshot);
		const teamIds = slots.map((slot) => String(form.get(`slot_${slot.key}`) ?? '').trim());

		try {
			const result = await savePoolSixPicks({
				poolId: pool.id,
				userId: locals.user.id,
				teamIds
			});

			if (result.rejected) {
				return fail(400, { error: result.rejected, locked: result.locked });
			}

			try {
				await recalculatePoolScores({ poolId: pool.id, seedEmptyPicks: false });
			} catch {
				// card still saved
			}

			return { success: true };
		} catch (e) {
			return fail(400, {
				error: e instanceof Error ? e.message : 'Could not save Six Picks'
			});
		}
	},

	deadline: async ({ request, locals, params }) => {
		if (!locals.user) redirect(303, '/login');

		const pool = await db.getPool(params.id);
		if (!pool) return fail(404, { error: 'Pool not found' });

		const members = await db.listMembers(pool.id);
		const me = members.find((m) => m.userId === locals.user!.id);
		if (me?.role !== 'admin' && !locals.user.siteAdmin) {
			return fail(403, { error: 'Only a pool admin can set the deadline' });
		}

		const form = await request.formData();
		const parsed = parseDeadlineInput(String(form.get('deadline') ?? ''));
		if (parsed === 'invalid') {
			return fail(400, { error: 'Deadline must be a valid date' });
		}

		await db.savePool({ ...pool, sixPicksDeadline: parsed });
		return { deadlineSaved: true };
	},

	lockNow: async ({ locals, params }) => {
		if (!locals.user) redirect(303, '/login');

		const pool = await db.getPool(params.id);
		if (!pool) return fail(404, { error: 'Pool not found' });

		const members = await db.listMembers(pool.id);
		const me = members.find((m) => m.userId === locals.user!.id);
		if (me?.role !== 'admin' && !locals.user.siteAdmin) {
			return fail(403, { error: 'Only a pool admin can set the deadline' });
		}

		await db.savePool({ ...pool, sixPicksDeadline: new Date().toISOString() });
		return { deadlineSaved: true };
	},

	clearDeadline: async ({ locals, params }) => {
		if (!locals.user) redirect(303, '/login');

		const pool = await db.getPool(params.id);
		if (!pool) return fail(404, { error: 'Pool not found' });

		const members = await db.listMembers(pool.id);
		const me = members.find((m) => m.userId === locals.user!.id);
		if (me?.role !== 'admin' && !locals.user.siteAdmin) {
			return fail(403, { error: 'Only a pool admin can set the deadline' });
		}

		await db.savePool({ ...pool, sixPicksDeadline: null });
		return { deadlineSaved: true };
	}
};
