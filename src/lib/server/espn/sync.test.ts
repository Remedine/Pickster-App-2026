import { afterEach, describe, expect, it } from 'vitest';
import { EspnClient } from './client';
import scoreboardFixture from './fixtures/scoreboard-week1-mini.json';
import teamsFixture from './fixtures/teams-mini.json';
import { clearSeasonSnapshot, getSeasonSnapshot } from './store';
import { syncNflSeason } from './sync';

afterEach(() => {
	clearSeasonSnapshot();
});

describe('syncNflSeason', () => {
	it('loads teams, weeks, and games via client', async () => {
		const fetchImpl: typeof fetch = async (input) => {
			const url = String(input);
			if (url.includes('/teams')) {
				return new Response(JSON.stringify(teamsFixture), { status: 200 });
			}
			if (url.includes('/scoreboard')) {
				return new Response(JSON.stringify(scoreboardFixture), { status: 200 });
			}
			return new Response('not found', { status: 404 });
		};

		const client = new EspnClient({ fetchImpl });
		const result = await syncNflSeason({
			seasonYear: 2025,
			weeks: [1],
			includePreseason: false,
			includePostseason: false,
			client
		});

		expect(result.teamCount).toBe(4);
		expect(result.gameCount).toBe(3);
		expect(result.weekCount).toBeGreaterThanOrEqual(2);
		expect(result.included).toEqual({
			preseason: false,
			regular: true,
			postseason: false
		});

		const snap = getSeasonSnapshot();
		expect(snap.seasonYear).toBe(2025);
		expect(snap.games.some((g) => g.winnerTeamId === '21')).toBe(true);
		expect(snap.syncedAt).toBeTruthy();
	});

	it('defaults to preseason + postseason pulls', async () => {
		const scoreboardCalls: string[] = [];
		const fetchImpl: typeof fetch = async (input) => {
			const url = String(input);
			if (url.includes('/teams')) {
				return new Response(JSON.stringify(teamsFixture), { status: 200 });
			}
			if (url.includes('/scoreboard')) {
				scoreboardCalls.push(url);
				return new Response(JSON.stringify(scoreboardFixture), { status: 200 });
			}
			return new Response('not found', { status: 404 });
		};

		const client = new EspnClient({ fetchImpl });
		const result = await syncNflSeason({
			seasonYear: 2025,
			weeks: [1],
			client
		});

		expect(result.included.preseason).toBe(true);
		expect(result.included.postseason).toBe(true);

		const joined = scoreboardCalls.join('\n');
		expect(joined).toMatch(/seasontype=1/);
		expect(joined).toMatch(/seasontype=2/);
		expect(joined).toMatch(/seasontype=3/);
	});
});
