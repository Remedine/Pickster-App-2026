import type { Game } from '$lib/domain/nfl';
import { mergeUserPicks, type SavePickInput } from '$lib/domain/picks';
import { db } from '$lib/server/db';
import type { PoolRecord } from '$lib/server/db/types';

export async function savePoolPicks(options: {
	poolId: string;
	userId: string;
	games: Game[];
	submissions: SavePickInput[];
	now?: Date;
}): Promise<{
	pool: PoolRecord;
	saved: number;
	rejected: Array<{ gameId: string; reason: string }>;
}> {
	const pool = await db.getPool(options.poolId);
	if (!pool) throw new Error('Pool not found');

	const member = await db.isMember(options.poolId, options.userId);
	if (!member) throw new Error('Not a pool member');

	const result = mergeUserPicks({
		userId: options.userId,
		existing: pool.picks,
		games: options.games,
		submissions: options.submissions,
		now: options.now
	});

	const updated = await db.savePool({
		...pool,
		picks: result.picks
	});

	return {
		pool: updated,
		saved: result.saved.length,
		rejected: result.rejected
	};
}
