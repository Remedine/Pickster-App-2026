import { describe, expect, it } from 'vitest';
import scoreboardFixture from './fixtures/scoreboard-week1-mini.json';
import teamsFixture from './fixtures/teams-mini.json';
import {
	mapEspnStatus,
	mergeGames,
	normalizeCalendar,
	normalizeScoreboard,
	normalizeTeams
} from './normalize';
import type { EspnScoreboard, EspnTeamsResponse } from './types';

describe('mapEspnStatus', () => {
	it('maps final', () => {
		expect(mapEspnStatus({ name: 'STATUS_FINAL', state: 'post', completed: true })).toBe(
			'final'
		);
	});

	it('maps scheduled', () => {
		expect(mapEspnStatus({ name: 'STATUS_SCHEDULED', state: 'pre' })).toBe('scheduled');
	});

	it('maps in progress', () => {
		expect(mapEspnStatus({ name: 'STATUS_IN_PROGRESS', state: 'in' })).toBe('in_progress');
	});

	it('maps cancelled', () => {
		expect(mapEspnStatus({ name: 'STATUS_CANCELED' })).toBe('cancelled');
	});
});

describe('normalizeTeams', () => {
	it('normalizes teams with conference', () => {
		const teams = normalizeTeams(teamsFixture as EspnTeamsResponse);
		expect(teams).toHaveLength(4);
		const phi = teams.find((t) => t.abbr === 'PHI');
		expect(phi).toMatchObject({
			id: '21',
			conference: 'NFC',
			name: 'Philadelphia Eagles'
		});
		expect(phi?.logoUrl).toContain('phi');
		const kc = teams.find((t) => t.abbr === 'KC');
		expect(kc?.conference).toBe('AFC');
	});
});

describe('normalizeScoreboard', () => {
	const games = normalizeScoreboard(scoreboardFixture as EspnScoreboard);

	it('parses all events', () => {
		expect(games).toHaveLength(3);
	});

	it('sets winner on final games', () => {
		const phiDal = games.find((g) => g.id === '401772510');
		expect(phiDal).toMatchObject({
			status: 'final',
			homeTeamId: '21',
			awayTeamId: '6',
			homeScore: 24,
			awayScore: 20,
			winnerTeamId: '21',
			isTie: false
		});
	});

	it('detects ties when neither winner', () => {
		const tie = games.find((g) => g.id === '401772999');
		expect(tie).toMatchObject({
			status: 'final',
			isTie: true,
			winnerTeamId: null,
			homeScore: 20,
			awayScore: 20
		});
	});

	it('keeps scheduled games open', () => {
		const upcoming = games.find((g) => g.id === '401772000');
		expect(upcoming).toMatchObject({
			status: 'scheduled',
			homeScore: null,
			awayScore: null,
			winnerTeamId: null,
			isTie: false
		});
	});
});

describe('normalizeCalendar', () => {
	it('reads week entries', () => {
		const weeks = normalizeCalendar(scoreboardFixture as EspnScoreboard, 2025);
		expect(weeks).toEqual(
			expect.arrayContaining([
				expect.objectContaining({ seasonYear: 2025, seasonType: 2, week: 1, label: 'Week 1' }),
				expect.objectContaining({ week: 2, label: 'Week 2' })
			])
		);
	});
});

describe('mergeGames', () => {
	it('upserts by id', () => {
		const a = normalizeScoreboard(scoreboardFixture as EspnScoreboard);
		const updated = { ...a[0], homeScore: 99 };
		const merged = mergeGames(a, [updated]);
		expect(merged).toHaveLength(3);
		expect(merged.find((g) => g.id === a[0].id)?.homeScore).toBe(99);
	});
});
