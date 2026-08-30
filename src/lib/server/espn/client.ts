import type { SeasonType } from '$lib/domain/nfl';
import type { EspnScoreboard, EspnTeamsResponse } from './types';

const SITE_API = 'https://site.api.espn.com/apis/site/v2/sports/football/nfl';

export type EspnClientOptions = {
	/** Injected for tests */
	fetchImpl?: typeof fetch;
	baseUrl?: string;
};

export class EspnClient {
	private fetchImpl: typeof fetch;
	private baseUrl: string;

	constructor(options: EspnClientOptions = {}) {
		this.fetchImpl = options.fetchImpl ?? fetch;
		this.baseUrl = options.baseUrl ?? SITE_API;
	}

	async getTeams(): Promise<EspnTeamsResponse> {
		return this.getJson<EspnTeamsResponse>(`${this.baseUrl}/teams?limit=32`);
	}

	/**
	 * Scoreboard for a given season type + week.
	 * `dates` is the season year string ESPN expects (e.g. "2025", "2026").
	 */
	async getScoreboard(params: {
		seasonType: SeasonType;
		week: number;
		dates: number | string;
	}): Promise<EspnScoreboard> {
		const url = new URL(`${this.baseUrl}/scoreboard`);
		url.searchParams.set('seasontype', String(params.seasonType));
		url.searchParams.set('week', String(params.week));
		url.searchParams.set('dates', String(params.dates));
		return this.getJson<EspnScoreboard>(url.toString());
	}

	/** Current/default scoreboard (useful for calendar + live week). */
	async getCurrentScoreboard(): Promise<EspnScoreboard> {
		return this.getJson<EspnScoreboard>(`${this.baseUrl}/scoreboard`);
	}

	private async getJson<T>(url: string): Promise<T> {
		const res = await this.fetchImpl(url, {
			headers: {
				Accept: 'application/json',
				'User-Agent': 'PicksterApp/0.1 (NFL pick pool; local dev)'
			}
		});
		if (!res.ok) {
			throw new Error(`ESPN request failed ${res.status} ${res.statusText}: ${url}`);
		}
		return (await res.json()) as T;
	}
}
