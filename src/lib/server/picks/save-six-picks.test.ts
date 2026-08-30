import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { memoryDb, resetMemoryDbForTests } from '$lib/server/db/memory';
import { clearSeasonSnapshot, setSeasonSnapshot } from '$lib/server/espn/store';
import type { Game, SeasonSnapshot } from '$lib/domain/nfl';
import { savePoolSixPicks } from './save-six-picks';

function game(over: Partial<Game> & Pick<Game, 'id'>): Game {
	return {
		seasonYear: 2025,
		seasonType: 2,
		week: 1,
		name: 'Test',
		shortName: 'A @ B',
		kickoff: '2025-09-07T17:00:00Z',
		homeTeamId: '12',
		awayTeamId: '2',
		homeScore: 24,
		awayScore: 17,
		status: 'final',
		winnerTeamId: '12',
		isTie: false,
		...over
	};
}

async function seedMemberPool() {
	const { user } = await memoryDb.register({
		email: 'six@example.com',
		password: 'secret1',
		name: 'Sixer'
	});
	const req = await memoryDb.createPoolRequest({
		user,
		name: 'Six League',
		seasonYear: 2026
	});
	const { pool } = await memoryDb.resolvePoolRequest(req.id, 'approved');
	return { user, pool: pool! };
}

beforeEach(() => {
	resetMemoryDbForTests();
	clearSeasonSnapshot();
});

afterEach(() => {
	clearSeasonSnapshot();
});

describe('savePoolSixPicks', () => {
	it('persists SixPicksSelection on the pool via the memory contract', async () => {
		const { user, pool } = await seedMemberPool();
		const teamIds = ['12', '21', '2', '6', '20', '19'];

		const result = await savePoolSixPicks({
			poolId: pool.id,
			userId: user.id,
			teamIds
		});

		expect(result.rejected).toBeNull();
		expect(result.pool.sixPicks).toEqual([{ userId: user.id, teamIds }]);

		const reloaded = await memoryDb.getPool(pool.id);
		expect(reloaded?.sixPicks).toEqual([{ userId: user.id, teamIds }]);
	});

	it('rejects a save after sixPicksDeadline and leaves the stored card', async () => {
		const { user, pool } = await seedMemberPool();
		const teamIds = ['12', '21', '2', '6', '20', '19'];
		await savePoolSixPicks({ poolId: pool.id, userId: user.id, teamIds });

		const lockedPool = await memoryDb.getPool(pool.id);
		await memoryDb.savePool({
			...lockedPool!,
			sixPicksDeadline: '2026-09-01T00:00:00.000Z'
		});

		const result = await savePoolSixPicks({
			poolId: pool.id,
			userId: user.id,
			teamIds: ['33', '9', '15', '8', '13', '29'],
			now: new Date('2026-09-02T00:00:00.000Z')
		});

		expect(result.locked).toBe(true);
		expect(result.rejected).toBe('Six Picks are locked');
		const reloaded = await memoryDb.getPool(pool.id);
		expect(reloaded?.sixPicks[0]?.teamIds).toEqual(teamIds);
	});

	it('rejects a non-member', async () => {
		const { pool } = await seedMemberPool();
		const { user: stranger } = await memoryDb.register({
			email: 'nope@example.com',
			password: 'secret1',
			name: 'Nope'
		});
		await expect(
			savePoolSixPicks({
				poolId: pool.id,
				userId: stranger.id,
				teamIds: ['12', '21', '2', '6', '20', '19']
			})
		).rejects.toThrow('Not a pool member');
	});

	it('uses prior-year snapshot buckets when games exist', async () => {
		const { user, pool } = await seedMemberPool();
		const snap: SeasonSnapshot = {
			seasonYear: 2025,
			teams: [],
			weeks: [],
			syncedAt: null,
			games: [
				game({
					id: 'afc-wc',
					seasonType: 3,
					week: 1,
					homeTeamId: '12',
					awayTeamId: '33',
					winnerTeamId: '12'
				}),
				game({
					id: 'nfc-wc',
					seasonType: 3,
					week: 1,
					homeTeamId: '21',
					awayTeamId: '6',
					winnerTeamId: '21'
				})
			]
		};
		setSeasonSnapshot(snap);

		// 2 (BUF) did not make the playoffs in this snapshot — not allowed in good-AFC
		const rejected = await savePoolSixPicks({
			poolId: pool.id,
			userId: user.id,
			teamIds: ['2', '21', '15', '8', '20', '19']
		});
		expect(rejected.rejected).toMatch(/not in this bucket/);

		// 6 (DAL) made the playoffs here, so they belong in good-NFC — use 8 in medium
		const ok = await savePoolSixPicks({
			poolId: pool.id,
			userId: user.id,
			teamIds: ['12', '21', '2', '8', '20', '19']
		});
		expect(ok.rejected).toBeNull();
		expect(ok.pool.sixPicks[0]?.teamIds[0]).toBe('12');
	});
});
