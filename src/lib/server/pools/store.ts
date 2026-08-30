import type {
	MemberSeasonScore,
	MemberWeekResult,
	PickRecord,
	ScoreEvent,
	SixPicksSelection
} from '$lib/domain/scoring-engine';
import { RULE_PACK_2026, type RulePack } from '$lib/domain/scoring-rules';

export type PoolMember = {
	userId: string;
	displayName: string;
};

export type Pool = {
	id: string;
	name: string;
	seasonYear: number;
	rulesId: string;
	rulesVersion: number;
	/** Frozen rules used for scoring until admin changes pack + recalculates */
	rulesSnapshot: RulePack;
	members: PoolMember[];
	picks: PickRecord[];
	sixPicks: SixPicksSelection[];
	playoffByeTeamIds: string[];
	weekResults: MemberWeekResult[];
	scoreEvents: ScoreEvent[];
	seasonScores: MemberSeasonScore[];
	lastRecalculatedAt: string | null;
	updatedAt: string;
};

const pools = new Map<string, Pool>();

function now() {
	return new Date().toISOString();
}

/** Seed a demo pool so admin recalculate is meaningful before full auth. */
function ensureDemoPool(): void {
	if (pools.has('demo-pool')) return;

	const rules = structuredClone(RULE_PACK_2026);
	const pool: Pool = {
		id: 'demo-pool',
		name: 'Demo Picksters',
		seasonYear: 2025,
		rulesId: rules.id,
		rulesVersion: rules.version,
		rulesSnapshot: rules,
		members: [
			{ userId: 'alice', displayName: 'Alice' },
			{ userId: 'bob', displayName: 'Bob' },
			{ userId: 'carol', displayName: 'Carol' }
		],
		// Picks reference game ids from live ESPN after sync; also work with engine tests
		picks: [],
		sixPicks: [
			{ userId: 'alice', teamIds: ['21', '12', '2', '6', '33', '18'] },
			{ userId: 'bob', teamIds: ['12', '21', '4', '25', '30', '19'] },
			{ userId: 'carol', teamIds: ['33', '15', '9', '14', '20', '22'] }
		],
		playoffByeTeamIds: [],
		weekResults: [],
		scoreEvents: [],
		seasonScores: [],
		lastRecalculatedAt: null,
		updatedAt: now()
	};
	pools.set(pool.id, pool);
}

ensureDemoPool();

export function listPools(): Pool[] {
	ensureDemoPool();
	return [...pools.values()].map((p) => structuredClone(p));
}

export function getPool(id: string): Pool | undefined {
	ensureDemoPool();
	const p = pools.get(id);
	return p ? structuredClone(p) : undefined;
}

export function savePool(pool: Pool): Pool {
	const copy = structuredClone(pool);
	copy.updatedAt = now();
	pools.set(copy.id, copy);
	return structuredClone(copy);
}

export function updatePoolRules(poolId: string, pack: RulePack): Pool {
	const existing = pools.get(poolId);
	if (!existing) throw new Error(`Pool not found: ${poolId}`);
	existing.rulesId = pack.id;
	existing.rulesVersion = pack.version;
	existing.rulesSnapshot = structuredClone(pack);
	existing.updatedAt = now();
	return structuredClone(existing);
}

export function applyRecalculation(
	poolId: string,
	result: {
		weekResults: MemberWeekResult[];
		scoreEvents: ScoreEvent[];
		seasonScores: MemberSeasonScore[];
	}
): Pool {
	const existing = pools.get(poolId);
	if (!existing) throw new Error(`Pool not found: ${poolId}`);
	existing.weekResults = structuredClone(result.weekResults);
	existing.scoreEvents = structuredClone(result.scoreEvents);
	existing.seasonScores = structuredClone(result.seasonScores);
	existing.lastRecalculatedAt = now();
	existing.updatedAt = existing.lastRecalculatedAt;
	return structuredClone(existing);
}

/** Merge demo picks from final games when empty (auto-seed for admin demo). */
export function seedDemoPicksFromGames(
	poolId: string,
	games: { id: string; homeTeamId: string; awayTeamId: string; status: string }[]
): void {
	const pool = pools.get(poolId);
	if (!pool || pool.picks.length > 0) return;
	const finals = games.filter((g) => g.status === 'final').slice(0, 8);
	if (finals.length === 0) return;

	const picks: PickRecord[] = [];
	for (const member of pool.members) {
		for (let i = 0; i < finals.length; i++) {
			const g = finals[i];
			// Alternate correctness patterns so standings aren't identical
			const pickHome = (member.userId.charCodeAt(0) + i) % 2 === 0;
			picks.push({
				userId: member.userId,
				gameId: g.id,
				pickedTeamId: pickHome ? g.homeTeamId : g.awayTeamId
			});
		}
	}
	pool.picks = picks;
	pool.updatedAt = now();
}

export function clearPoolsForTests(): void {
	pools.clear();
	ensureDemoPool();
}
