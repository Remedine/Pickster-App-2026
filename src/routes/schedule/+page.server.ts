import type { SeasonType } from '$lib/domain/nfl';
import { getSeasonSnapshot, getTeamMap } from '$lib/server/espn';
import type { PageServerLoad } from './$types';

const SEASON_TYPES: SeasonType[] = [1, 2, 3];

function isSeasonType(n: number): n is SeasonType {
	return n === 1 || n === 2 || n === 3 || n === 4;
}

export const load: PageServerLoad = async ({ url }) => {
	const snap = getSeasonSnapshot();
	const weekParam = url.searchParams.get('week');
	const rawType = Number(url.searchParams.get('seasonType') ?? '2');
	const seasonType: SeasonType = isSeasonType(rawType) ? rawType : 2;

	const weeksByType = Object.fromEntries(
		SEASON_TYPES.map((type) => [
			type,
			snap.weeks
				.filter((w) => w.seasonType === type)
				.sort((a, b) => a.week - b.week)
		])
	) as Record<SeasonType, typeof snap.weeks>;

	// Prefer a non-final week in the selected type; else first week of that type; else regular W1
	const typeWeeks = weeksByType[seasonType] ?? [];
	const defaultWeek =
		snap.games.find((g) => g.seasonType === seasonType && g.status !== 'final')?.week ??
		typeWeeks[0]?.week ??
		snap.games.find((g) => g.seasonType === seasonType)?.week ??
		1;

	const week = weekParam ? Number(weekParam) : defaultWeek;

	const teamMap = getTeamMap();
	const games = snap.games
		.filter((g) => g.seasonType === seasonType && g.week === week)
		.map((g) => ({
			...g,
			home: teamMap.get(g.homeTeamId) ?? null,
			away: teamMap.get(g.awayTeamId) ?? null
		}));

	const availableTypes = SEASON_TYPES.filter(
		(t) => weeksByType[t].length > 0 || snap.games.some((g) => g.seasonType === t)
	);

	return {
		seasonYear: snap.seasonYear,
		syncedAt: snap.syncedAt,
		week,
		seasonType,
		weeks: typeWeeks,
		availableTypes,
		games,
		teamCount: snap.teams.length,
		gameCount: snap.games.length,
		counts: {
			preseason: snap.games.filter((g) => g.seasonType === 1).length,
			regular: snap.games.filter((g) => g.seasonType === 2).length,
			postseason: snap.games.filter((g) => g.seasonType === 3).length
		}
	};
};
