import type { Game, SeasonSnapshot, Team, WeekMeta } from '$lib/domain/nfl';

/**
 * Process-memory season cache until PocketBase is wired (Phase 2).
 * Survives for the life of the Node process only.
 */
let snapshot: SeasonSnapshot = {
	seasonYear: 0,
	teams: [],
	weeks: [],
	games: [],
	syncedAt: null
};

export function getSeasonSnapshot(): SeasonSnapshot {
	return {
		...snapshot,
		teams: [...snapshot.teams],
		weeks: [...snapshot.weeks],
		games: [...snapshot.games]
	};
}

export function setSeasonSnapshot(next: SeasonSnapshot): void {
	snapshot = {
		seasonYear: next.seasonYear,
		teams: [...next.teams],
		weeks: [...next.weeks],
		games: [...next.games],
		syncedAt: next.syncedAt
	};
}

export function updateSeasonParts(partial: {
	seasonYear?: number;
	teams?: Team[];
	weeks?: WeekMeta[];
	games?: Game[];
	syncedAt?: string | null;
}): SeasonSnapshot {
	snapshot = {
		seasonYear: partial.seasonYear ?? snapshot.seasonYear,
		teams: partial.teams ? [...partial.teams] : snapshot.teams,
		weeks: partial.weeks ? [...partial.weeks] : snapshot.weeks,
		games: partial.games ? [...partial.games] : snapshot.games,
		syncedAt: partial.syncedAt !== undefined ? partial.syncedAt : snapshot.syncedAt
	};
	return getSeasonSnapshot();
}

export function clearSeasonSnapshot(): void {
	snapshot = {
		seasonYear: 0,
		teams: [],
		weeks: [],
		games: [],
		syncedAt: null
	};
}

export function getGamesForWeek(
	seasonYear: number,
	seasonType: number,
	week: number
): Game[] {
	return getSeasonSnapshot().games.filter(
		(g) => g.seasonYear === seasonYear && g.seasonType === seasonType && g.week === week
	);
}

export function getTeamMap(): Map<string, Team> {
	return new Map(getSeasonSnapshot().teams.map((t) => [t.id, t]));
}
