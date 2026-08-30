import { recalculatePool } from '$lib/domain/scoring-engine';
import type { RulePack } from '$lib/domain/scoring-rules';
import { db } from '$lib/server/db';
import type { PoolRecord } from '$lib/server/db/types';
import { getSeasonSnapshot } from '$lib/server/espn/store';
import { getRegisteredRulePack } from '$lib/server/rules/registry';

export type RecalculateOptions = {
	poolId: string;
	/** Change rules before scoring */
	rulesId?: string;
	rulesVersion?: number;
	rules?: RulePack;
	/**
	 * If true and the pool has zero picks, invent demo picks from finals (admin/demo only).
	 * Member-facing recalculate should leave this false.
	 */
	seedEmptyPicks?: boolean;
};

export type RecalculateResult = {
	pool: PoolRecord;
	summary: {
		members: number;
		games: number;
		picks: number;
		weekResults: number;
		scoreEvents: number;
		rulesKey: string;
	};
};

/**
 * Rebuild derived scores for a pool from picks + ESPN games + RulePack snapshot.
 */
export async function recalculatePoolScores(
	options: RecalculateOptions
): Promise<RecalculateResult> {
	const existing = await db.getPool(options.poolId);
	if (!existing) throw new Error(`Pool not found: ${options.poolId}`);

	let rules = existing.rulesSnapshot;

	if (options.rules) {
		rules = options.rules;
	} else if (options.rulesId != null && options.rulesVersion != null) {
		const found = getRegisteredRulePack(options.rulesId, options.rulesVersion);
		if (!found) {
			throw new Error(`Rule pack not found: ${options.rulesId}@${options.rulesVersion}`);
		}
		rules = found;
	}

	const members = await db.listMembers(options.poolId);
	const season = getSeasonSnapshot();
	const games =
		season.games.filter((g) => g.seasonYear === existing.seasonYear).length > 0
			? season.games.filter((g) => g.seasonYear === existing.seasonYear)
			: season.games;

	let picks = existing.picks;
	if (options.seedEmptyPicks && picks.length === 0 && members.length > 0) {
		picks = seedPicksFromFinals(
			members.map((m) => m.userId),
			games
		);
	}

	const output = recalculatePool({
		rules,
		memberIds: members.map((m) => m.userId),
		games,
		picks,
		sixPicks: existing.sixPicks,
		playoffByeTeamIds: existing.playoffByeTeamIds
	});

	const updated: PoolRecord = {
		...existing,
		rulesId: rules.id,
		rulesVersion: rules.version,
		rulesSnapshot: structuredClone(rules),
		picks,
		weekResults: output.weekResults,
		scoreEvents: output.scoreEvents,
		seasonScores: output.seasonScores,
		lastRecalculatedAt: new Date().toISOString()
	};

	const saved = await db.savePool(updated);

	return {
		pool: saved,
		summary: {
			members: members.length,
			games: games.length,
			picks: saved.picks.length,
			weekResults: saved.weekResults.length,
			scoreEvents: saved.scoreEvents.length,
			rulesKey: `${saved.rulesId}@${saved.rulesVersion}`
		}
	};
}

/** @deprecated Prefer recalculatePoolScores — kept for admin API naming */
export async function applyRulePackAndRecalculate(
	options: RecalculateOptions
): Promise<RecalculateResult> {
	return recalculatePoolScores({
		...options,
		seedEmptyPicks: options.seedEmptyPicks ?? true
	});
}

function seedPicksFromFinals(
	userIds: string[],
	games: { id: string; homeTeamId: string; awayTeamId: string; status: string }[]
) {
	const finals = games.filter((g) => g.status === 'final').slice(0, 12);
	const picks: { userId: string; gameId: string; pickedTeamId: string }[] = [];
	for (const userId of userIds) {
		for (let i = 0; i < finals.length; i++) {
			const g = finals[i];
			const pickHome = (userId.charCodeAt(0) + i) % 2 === 0;
			picks.push({
				userId,
				gameId: g.id,
				pickedTeamId: pickHome ? g.homeTeamId : g.awayTeamId
			});
		}
	}
	return picks;
}
