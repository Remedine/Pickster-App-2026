import type { Game, SeasonType, Team, WeekMeta } from '$lib/domain/nfl';
import { isGameLocked } from '$lib/domain/picks';
import type { RulePack } from '$lib/domain/scoring-rules';
import { getSeasonSnapshot, getTeamMap } from '$lib/server/espn/store';

export type PickGameView = Game & {
	home: Team | null;
	away: Team | null;
	locked: boolean;
	myPickTeamId: string | null;
	result: 'correct' | 'wrong' | 'pending' | 'tie' | 'cancelled' | 'none';
};

export function resolveWeekGames(options: {
	seasonYear: number;
	seasonType: SeasonType;
	week: number;
	rules: RulePack;
}): { games: Game[]; weeks: WeekMeta[]; teams: Team[] } {
	const snap = getSeasonSnapshot();
	const allowed = new Set(options.rules.pickem.seasonTypes);

	// Prefer pool season year; if empty cache, use whatever year is loaded
	let games = snap.games.filter(
		(g) =>
			g.seasonType === options.seasonType &&
			g.week === options.week &&
			allowed.has(g.seasonType)
	);

	const yearGames = games.filter((g) => g.seasonYear === options.seasonYear);
	if (yearGames.length > 0) games = yearGames;

	const weeks = snap.weeks
		.filter((w) => allowed.has(w.seasonType as SeasonType) && w.seasonType === options.seasonType)
		.sort((a, b) => a.week - b.week);

	return { games, weeks, teams: snap.teams };
}

export function defaultPickemWeek(options: {
	seasonYear: number;
	rules: RulePack;
}): { seasonType: SeasonType; week: number } {
	const snap = getSeasonSnapshot();
	const allowed = options.rules.pickem.seasonTypes;
	const preferredType = (allowed.includes(2) ? 2 : allowed[0] ?? 2) as SeasonType;

	const candidates = snap.games.filter(
		(g) =>
			g.seasonType === preferredType &&
			allowed.includes(g.seasonType) &&
			(snap.seasonYear === 0 ||
				g.seasonYear === options.seasonYear ||
				g.seasonYear === snap.seasonYear)
	);

	const open = candidates.find((g) => g.status === 'scheduled' || g.status === 'in_progress');
	if (open) return { seasonType: open.seasonType, week: open.week };

	const last = candidates.sort((a, b) => b.week - a.week)[0];
	if (last) return { seasonType: last.seasonType, week: last.week };

	return { seasonType: preferredType, week: 1 };
}

export function buildPickGameViews(
	games: Game[],
	picksByGameId: Map<string, string>,
	now: Date = new Date()
): PickGameView[] {
	const teamMap = getTeamMap();
	return games
		.slice()
		.sort((a, b) => a.kickoff.localeCompare(b.kickoff))
		.map((g) => {
			const myPickTeamId = picksByGameId.get(g.id) ?? null;
			let result: PickGameView['result'] = 'none';
			if (g.status === 'cancelled') result = 'cancelled';
			else if (g.status === 'final' && g.isTie) result = 'tie';
			else if (g.status === 'final' && g.winnerTeamId) {
				if (!myPickTeamId) result = 'wrong';
				else if (myPickTeamId === g.winnerTeamId) result = 'correct';
				else result = 'wrong';
			} else if (myPickTeamId) result = 'pending';
			else result = 'none';

			return {
				...g,
				home: teamMap.get(g.homeTeamId) ?? null,
				away: teamMap.get(g.awayTeamId) ?? null,
				locked: isGameLocked(g, now),
				myPickTeamId,
				result
			};
		});
}
