import { describe, expect, it } from 'vitest';
import type { Game } from './nfl';
import { RULE_PACK_2026 } from './scoring-rules';
import {
	classifyPriorYearBuckets,
	classifyTeamTier,
	isSixPicksLocked,
	mergeSixPicks,
	parseDeadlineInput,
	sixPickSlots,
	validateSixPickTeamIds
} from './six-picks';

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

const slots = sixPickSlots(RULE_PACK_2026);

function conferenceOnlyAllowed(): Record<string, string[]> {
	return {
		'good-AFC': ['2', '12', '33'],
		'good-NFC': ['21', '6', '9'],
		'medium-AFC': ['2', '12', '33', '15'],
		'medium-NFC': ['21', '6', '9', '8'],
		'bad-AFC': ['2', '12', '20'],
		'bad-NFC': ['21', '19', '29']
	};
}

describe('sixPickSlots', () => {
	it('builds six slots from RulePack buckets (tier × conference)', () => {
		expect(slots.map((s) => s.key)).toEqual([
			'good-AFC',
			'good-NFC',
			'medium-AFC',
			'medium-NFC',
			'bad-AFC',
			'bad-NFC'
		]);
	});
});

describe('parseDeadlineInput', () => {
	it('clears an empty value', () => {
		expect(parseDeadlineInput('')).toBeNull();
		expect(parseDeadlineInput('   ')).toBeNull();
	});

	it('accepts datetime-local and ISO', () => {
		const local = parseDeadlineInput('2026-08-29T12:00');
		expect(local).not.toBe('invalid');
		expect(local).toMatch(/^\d{4}-\d{2}-\d{2}T/);
		expect(parseDeadlineInput('2026-09-07T17:00:00.000Z')).toBe('2026-09-07T17:00:00.000Z');
	});

	it('accepts a US-style datetime-local fallback', () => {
		const parsed = parseDeadlineInput('08/29/2026T12:00');
		expect(parsed).not.toBe('invalid');
		expect(parsed).not.toBeNull();
	});

	it('rejects garbage', () => {
		expect(parseDeadlineInput('next tuesday')).toBe('invalid');
	});
});

describe('isSixPicksLocked', () => {
	it('is open when deadline is unset', () => {
		expect(isSixPicksLocked(null, new Date('2026-09-01T00:00:00Z'))).toBe(false);
		expect(isSixPicksLocked(undefined, new Date('2026-09-01T00:00:00Z'))).toBe(false);
	});

	it('locks at and after the deadline', () => {
		const deadline = '2026-09-07T17:00:00.000Z';
		expect(isSixPicksLocked(deadline, new Date('2026-09-07T16:59:59.000Z'))).toBe(false);
		expect(isSixPicksLocked(deadline, new Date('2026-09-07T17:00:00.000Z'))).toBe(true);
		expect(isSixPicksLocked(deadline, new Date('2026-09-08T00:00:00.000Z'))).toBe(true);
	});

	it('treats an unparseable deadline as unlocked', () => {
		expect(isSixPicksLocked('not-a-date', new Date())).toBe(false);
	});
});

describe('classifyTeamTier', () => {
	it('uses playoff appearance for good', () => {
		const games = [
			game({ id: 'r1', seasonType: 2, homeTeamId: '12', awayTeamId: '2', winnerTeamId: '2' }),
			game({
				id: 'p1',
				seasonType: 3,
				week: 1,
				homeTeamId: '12',
				awayTeamId: '33',
				winnerTeamId: '12'
			})
		];
		expect(classifyTeamTier('12', games, 2025, RULE_PACK_2026)).toBe('good');
		expect(classifyTeamTier('2', games, 2025, RULE_PACK_2026)).toBe('medium');
	});

	it('ignores Pro Bowl week 4 as a playoff berth', () => {
		const games = [
			game({
				id: 'pb',
				seasonType: 3,
				week: 4,
				homeTeamId: '20',
				awayTeamId: '19',
				winnerTeamId: '20'
			}),
			game({
				id: 'r1',
				seasonType: 2,
				homeTeamId: '20',
				awayTeamId: '2',
				winnerTeamId: '2',
				homeScore: 10,
				awayScore: 20
			})
		];
		expect(classifyTeamTier('20', games, 2025, RULE_PACK_2026)).toBe('bad');
	});

	it('sends .500 teams to the fiveHundred bucket (medium)', () => {
		const games = [
			game({
				id: 'w',
				week: 1,
				homeTeamId: '15',
				awayTeamId: '17',
				winnerTeamId: '15'
			}),
			game({
				id: 'l',
				week: 2,
				homeTeamId: '15',
				awayTeamId: '12',
				winnerTeamId: '12'
			})
		];
		expect(classifyTeamTier('15', games, 2025, RULE_PACK_2026)).toBe('medium');
	});

	it('returns null when the team has no prior-year games', () => {
		expect(classifyTeamTier('12', [], 2025, RULE_PACK_2026)).toBeNull();
	});
});

describe('classifyPriorYearBuckets', () => {
	it('reads pool.seasonYear - 1 from the ESPN game snapshot', () => {
		const games = [
			game({ id: 'old', seasonYear: 2024, homeTeamId: '12', awayTeamId: '2', winnerTeamId: '12' }),
			game({
				id: 'playoff',
				seasonYear: 2025,
				seasonType: 3,
				week: 1,
				homeTeamId: '21',
				awayTeamId: '6',
				winnerTeamId: '21'
			}),
			game({
				id: 'reg',
				seasonYear: 2025,
				homeTeamId: '2',
				awayTeamId: '20',
				winnerTeamId: '2'
			})
		];
		const out = classifyPriorYearBuckets({
			rules: RULE_PACK_2026,
			seasonYear: 2026,
			games
		});
		expect(out.priorYear).toBe(2025);
		expect(out.classified).toBe(true);
		expect(out.playoffData).toBe(true);
		expect(out.allowedBySlot['good-NFC']).toContain('21');
		expect(out.allowedBySlot['good-NFC']).not.toContain('12');
		expect(out.allowedBySlot['medium-AFC']).toContain('2');
	});

	it('falls back to conference lists when prior-year games are missing', () => {
		const out = classifyPriorYearBuckets({
			rules: RULE_PACK_2026,
			seasonYear: 2026,
			games: []
		});
		expect(out.classified).toBe(false);
		expect(out.fallbackSlots).toHaveLength(6);
		expect(out.allowedBySlot['good-AFC'].length).toBe(16);
		expect(out.allowedBySlot['good-NFC'].length).toBe(16);
	});
});

describe('validateSixPickTeamIds', () => {
	const allowed = conferenceOnlyAllowed();

	it('requires exactly one team per slot', () => {
		expect(validateSixPickTeamIds(['2', '21'], slots, allowed)).toMatch(/6 slots/);
		expect(validateSixPickTeamIds(['2', '21', '12', '6', '', '19'], slots, allowed)).toMatch(
			/6 slots/
		);
	});

	it('rejects a team outside the slot bucket', () => {
		expect(validateSixPickTeamIds(['21', '21', '12', '6', '20', '19'], slots, allowed)).toMatch(
			/not in this bucket/
		);
	});

	it('rejects duplicate teams', () => {
		expect(validateSixPickTeamIds(['2', '21', '2', '6', '20', '19'], slots, allowed)).toBe(
			'Each team can only be picked once'
		);
	});

	it('accepts a valid card', () => {
		expect(validateSixPickTeamIds(['12', '21', '33', '6', '20', '19'], slots, allowed)).toBeNull();
	});
});

describe('mergeSixPicks', () => {
	const allowed = conferenceOnlyAllowed();
	const valid = ['12', '21', '33', '6', '20', '19'];

	it('saves a member card and leaves other users alone', () => {
		const result = mergeSixPicks({
			userId: 'sam',
			existing: [{ userId: 'pal', teamIds: ['2', '9', '15', '8', '20', '29'] }],
			teamIds: valid,
			slots,
			allowedBySlot: allowed,
			deadline: null
		});
		expect(result.rejected).toBeNull();
		expect(result.saved?.teamIds).toEqual(valid);
		expect(result.sixPicks).toHaveLength(2);
		expect(result.sixPicks.find((s) => s.userId === 'pal')?.teamIds[0]).toBe('2');
	});

	it('replaces the same user on a second save', () => {
		const first = mergeSixPicks({
			userId: 'sam',
			existing: [],
			teamIds: valid,
			slots,
			allowedBySlot: allowed,
			deadline: null
		});
		const second = mergeSixPicks({
			userId: 'sam',
			existing: first.sixPicks,
			teamIds: ['2', '9', '15', '8', '20', '29'],
			slots,
			allowedBySlot: allowed,
			deadline: null
		});
		expect(second.sixPicks).toHaveLength(1);
		expect(second.saved?.teamIds[0]).toBe('2');
	});

	it('rejects after the deadline and keeps the previous card', () => {
		const existing = [{ userId: 'sam', teamIds: valid }];
		const result = mergeSixPicks({
			userId: 'sam',
			existing,
			teamIds: ['2', '9', '15', '8', '20', '29'],
			slots,
			allowedBySlot: allowed,
			deadline: '2026-09-01T00:00:00.000Z',
			now: new Date('2026-09-01T00:00:01.000Z')
		});
		expect(result.locked).toBe(true);
		expect(result.rejected).toBe('Six Picks are locked');
		expect(result.saved).toBeNull();
		expect(result.sixPicks.find((s) => s.userId === 'sam')?.teamIds).toEqual(valid);
	});

	it('saves when now is still before the deadline', () => {
		const result = mergeSixPicks({
			userId: 'sam',
			existing: [],
			teamIds: valid,
			slots,
			allowedBySlot: allowed,
			deadline: '2026-09-07T17:00:00.000Z',
			now: new Date('2026-09-07T16:59:59.000Z')
		});
		expect(result.locked).toBe(false);
		expect(result.saved?.teamIds).toEqual(valid);
	});

	it('does not persist invalid cards', () => {
		const existing = [{ userId: 'sam', teamIds: valid }];
		const result = mergeSixPicks({
			userId: 'sam',
			existing,
			teamIds: ['12', '21', '12', '6', '20', '19'],
			slots,
			allowedBySlot: allowed,
			deadline: null
		});
		expect(result.rejected).toBe('Each team can only be picked once');
		expect(result.sixPicks.find((s) => s.userId === 'sam')?.teamIds).toEqual(valid);
	});
});
