import { NFL_TEAMS } from '$lib/domain/nfl-teams';
import { classifyPriorYearBuckets, mergeSixPicks, sixPickSlots } from '$lib/domain/six-picks';
import { db } from '$lib/server/db';
import type { PoolRecord } from '$lib/server/db/types';
import { getSeasonSnapshot } from '$lib/server/espn/store';

export async function savePoolSixPicks(options: {
	poolId: string;
	userId: string;
	teamIds: string[];
	now?: Date;
}): Promise<{
	pool: PoolRecord;
	locked: boolean;
	rejected: string | null;
}> {
	const pool = await db.getPool(options.poolId);
	if (!pool) throw new Error('Pool not found');

	const member = await db.isMember(options.poolId, options.userId);
	if (!member) throw new Error('Not a pool member');

	const snap = getSeasonSnapshot();
	const classification = classifyPriorYearBuckets({
		rules: pool.rulesSnapshot,
		seasonYear: pool.seasonYear,
		games: snap.games,
		teams: NFL_TEAMS
	});

	const result = mergeSixPicks({
		userId: options.userId,
		existing: pool.sixPicks,
		teamIds: options.teamIds,
		slots: sixPickSlots(pool.rulesSnapshot),
		allowedBySlot: classification.allowedBySlot,
		deadline: pool.sixPicksDeadline,
		now: options.now
	});

	if (result.rejected) {
		return { pool, locked: result.locked, rejected: result.rejected };
	}

	const updated = await db.savePool({
		...pool,
		sixPicks: result.sixPicks
	});

	return { pool: updated, locked: false, rejected: null };
}
