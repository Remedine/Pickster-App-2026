import { describe, expect, it } from 'vitest';
import type { Game } from './nfl';
import { countCorrectPicks, isGameLocked, mergeUserPicks } from './picks';

const game = (over: Partial<Game> & Pick<Game, 'id' | 'kickoff' | 'status'>): Game => ({
	seasonYear: 2025,
	seasonType: 2,
	week: 1,
	name: 'A at B',
	shortName: 'A @ B',
	homeTeamId: 'h',
	awayTeamId: 'a',
	homeScore: null,
	awayScore: null,
	winnerTeamId: null,
	isTie: false,
	...over
});

describe('isGameLocked', () => {
	it('locks after kickoff', () => {
		const g = game({
			id: '1',
			kickoff: '2025-09-07T17:00:00.000Z',
			status: 'scheduled'
		});
		expect(isGameLocked(g, new Date('2025-09-07T17:00:00.000Z'))).toBe(true);
		expect(isGameLocked(g, new Date('2025-09-07T16:59:59.000Z'))).toBe(false);
	});

	it('locks in-progress and final', () => {
		const g = game({
			id: '1',
			kickoff: '2099-01-01T00:00:00.000Z',
			status: 'in_progress'
		});
		expect(isGameLocked(g, new Date('2020-01-01T00:00:00.000Z'))).toBe(true);
	});
});

describe('mergeUserPicks', () => {
	const future = game({
		id: 'g1',
		kickoff: '2099-09-07T17:00:00.000Z',
		status: 'scheduled'
	});
	const locked = game({
		id: 'g2',
		kickoff: '2020-09-07T17:00:00.000Z',
		status: 'scheduled'
	});

	it('saves unlocked picks', () => {
		const result = mergeUserPicks({
			userId: 'u1',
			existing: [],
			games: [future, locked],
			submissions: [{ gameId: 'g1', pickedTeamId: 'h' }],
			now: new Date('2025-01-01T00:00:00.000Z')
		});
		expect(result.saved).toHaveLength(1);
		expect(result.picks[0].pickedTeamId).toBe('h');
		expect(result.rejected).toHaveLength(0);
	});

	it('rejects locked game changes', () => {
		const result = mergeUserPicks({
			userId: 'u1',
			existing: [{ userId: 'u1', gameId: 'g2', pickedTeamId: 'a' }],
			games: [future, locked],
			submissions: [{ gameId: 'g2', pickedTeamId: 'h' }],
			now: new Date('2025-01-01T00:00:00.000Z')
		});
		expect(result.rejected[0]?.reason).toBe('Game is locked');
		expect(result.picks.find((p) => p.gameId === 'g2')?.pickedTeamId).toBe('a');
	});

	it('does not overwrite other users', () => {
		const result = mergeUserPicks({
			userId: 'u1',
			existing: [{ userId: 'u2', gameId: 'g1', pickedTeamId: 'a' }],
			games: [future],
			submissions: [{ gameId: 'g1', pickedTeamId: 'h' }],
			now: new Date('2025-01-01T00:00:00.000Z')
		});
		expect(result.picks).toHaveLength(2);
	});
});

describe('countCorrectPicks', () => {
	it('counts correct and wrong finals', () => {
		const games = [
			game({
				id: 'g1',
				kickoff: '2025-01-01T00:00:00Z',
				status: 'final',
				winnerTeamId: 'h',
				homeScore: 10,
				awayScore: 3
			}),
			game({
				id: 'g2',
				kickoff: '2025-01-01T00:00:00Z',
				status: 'final',
				winnerTeamId: 'a',
				homeTeamId: 'h2',
				awayTeamId: 'a',
				homeScore: 0,
				awayScore: 7
			})
		];
		const picks = [
			{ userId: 'u', gameId: 'g1', pickedTeamId: 'h' },
			{ userId: 'u', gameId: 'g2', pickedTeamId: 'h2' }
		];
		expect(countCorrectPicks('u', picks, games)).toMatchObject({
			correct: 1,
			wrong: 1,
			totalFinal: 2
		});
	});
});
