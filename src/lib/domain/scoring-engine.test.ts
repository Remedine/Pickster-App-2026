import { describe, expect, it } from 'vitest';
import type { Game } from './nfl';
import {
	awardWeekWon,
	rankScores,
	recalculatePool,
	scorePickemWeek
} from './scoring-engine';
import { RULE_PACK_2026, type RulePack } from './scoring-rules';

const baseGame = (over: Partial<Game> & Pick<Game, 'id'>): Game => ({
	seasonYear: 2025,
	seasonType: 2,
	week: 1,
	name: 'Test',
	shortName: 'A @ B',
	kickoff: '2025-09-07T17:00:00Z',
	homeTeamId: 'h',
	awayTeamId: 'a',
	homeScore: null,
	awayScore: null,
	status: 'final',
	winnerTeamId: 'h',
	isTie: false,
	...over
});

describe('awardWeekWon', () => {
	it('gives points to everyone at top-2 threshold including ties', () => {
		const counts = new Map([
			['u1', 12],
			['u2', 12],
			['u3', 11],
			['u4', 10]
		]);
		const awards = awardWeekWon(counts, RULE_PACK_2026);
		expect(awards.get('u1')).toBe(1);
		expect(awards.get('u2')).toBe(1);
		expect(awards.get('u3')).toBe(1);
		expect(awards.has('u4')).toBe(false);
	});
});

describe('rankScores competition', () => {
	it('uses 1,2,2,4', () => {
		const ranks = rankScores(
			new Map([
				['a', 10],
				['b', 8],
				['c', 8],
				['d', 5]
			]),
			'competition_golf',
			true
		);
		expect(ranks.get('a')).toBe(1);
		expect(ranks.get('b')).toBe(2);
		expect(ranks.get('c')).toBe(2);
		expect(ranks.get('d')).toBe(4);
	});
});

describe('recalculatePool with rule pack swap', () => {
	const games: Game[] = [
		baseGame({ id: 'g1', winnerTeamId: 'h', homeTeamId: 'h', awayTeamId: 'a' }),
		baseGame({
			id: 'g2',
			winnerTeamId: 'x',
			homeTeamId: 'x',
			awayTeamId: 'y',
			week: 1
		})
	];

	const picks = [
		{ userId: 'alice', gameId: 'g1', pickedTeamId: 'h' },
		{ userId: 'alice', gameId: 'g2', pickedTeamId: 'x' },
		{ userId: 'bob', gameId: 'g1', pickedTeamId: 'a' },
		{ userId: 'bob', gameId: 'g2', pickedTeamId: 'x' }
	];

	const sixPicks = [
		{ userId: 'alice', teamIds: ['h'] },
		{ userId: 'bob', teamIds: ['a'] }
	];

	it('scores pickem at 1 pt with default pack', () => {
		const out = recalculatePool({
			rules: RULE_PACK_2026,
			memberIds: ['alice', 'bob'],
			games,
			picks,
			sixPicks
		});
		const alice = out.seasonScores.find((s) => s.userId === 'alice')!;
		const bob = out.seasonScores.find((s) => s.userId === 'bob')!;
		expect(alice.pickemTotal).toBe(2);
		expect(bob.pickemTotal).toBe(1);
		// h won g1 → alice six picks +2
		expect(alice.sixPicksTotal).toBe(2);
		expect(bob.sixPicksTotal).toBe(0);
	});

	it('recalculates when pickem points change', () => {
		const rules: RulePack = {
			...RULE_PACK_2026,
			version: 2026.1,
			label: '3pt pickem experiment',
			pickem: { ...RULE_PACK_2026.pickem, pointsPerCorrect: 3 },
			sixPicks: {
				...RULE_PACK_2026.sixPicks,
				points: { ...RULE_PACK_2026.sixPicks.points, regular_win: 5 }
			}
		};
		const out = recalculatePool({
			rules,
			memberIds: ['alice', 'bob'],
			games,
			picks,
			sixPicks
		});
		expect(out.seasonScores.find((s) => s.userId === 'alice')?.pickemTotal).toBe(6);
		expect(out.seasonScores.find((s) => s.userId === 'alice')?.sixPicksTotal).toBe(5);
	});
});

describe('scorePickemWeek', () => {
	it('ignores non-final games', () => {
		const games = [
			baseGame({ id: 'g1', status: 'scheduled', winnerTeamId: null }),
			baseGame({ id: 'g2', status: 'final', winnerTeamId: 'h' })
		];
		const { correctCount, points } = scorePickemWeek(
			'u',
			{ seasonType: 2, week: 1 },
			games,
			[{ userId: 'u', gameId: 'g2', pickedTeamId: 'h' }],
			RULE_PACK_2026
		);
		expect(correctCount).toBe(1);
		expect(points).toBe(1);
	});
});
