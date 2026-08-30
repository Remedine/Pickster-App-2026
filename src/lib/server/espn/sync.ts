import type { SeasonType, WeekMeta } from '$lib/domain/nfl';
import { EspnClient } from './client';
import {
	mergeGames,
	normalizeCalendar,
	normalizeScoreboard,
	normalizeTeams
} from './normalize';
import { getSeasonSnapshot, updateSeasonParts } from './store';

/** ESPN week numbers by season type when calendar is missing. */
export const DEFAULT_PRESEASON_WEEKS = [1, 2, 3, 4] as const;
export const DEFAULT_REGULAR_WEEKS = Array.from({ length: 18 }, (_, i) => i + 1);
export const DEFAULT_POSTSEASON_WEEKS = [1, 2, 3, 4, 5] as const;

export type SyncOptions = {
	/** Target season year (e.g. 2026). Defaults to current calendar year. */
	seasonYear?: number;
	/** Regular-season weeks to pull. Default 1–18. */
	weeks?: number[];
	/**
	 * Pull preseason games (seasontype=1).
	 * Default **true** (nice-to-have for full calendar).
	 */
	includePreseason?: boolean;
	/**
	 * Pull postseason games (seasontype=3) — required for Six Picks playoff scoring.
	 * Default **true**.
	 */
	includePostseason?: boolean;
	client?: EspnClient;
};

export type SyncResult = {
	seasonYear: number;
	teamCount: number;
	weekCount: number;
	gameCount: number;
	syncedAt: string;
	included: {
		preseason: boolean;
		regular: boolean;
		postseason: boolean;
	};
};

export async function syncNflSeason(options: SyncOptions = {}): Promise<SyncResult> {
	const client = options.client ?? new EspnClient();
	const seasonYear = options.seasonYear ?? new Date().getFullYear();
	const regularWeeks = options.weeks ?? DEFAULT_REGULAR_WEEKS;
	const includePreseason = options.includePreseason ?? true;
	const includePostseason = options.includePostseason ?? true;

	const teamsPayload = await client.getTeams();
	const teams = normalizeTeams(teamsPayload);

	// Calendar from any scoreboard response that includes league.calendar
	const calendarBoard = await client.getScoreboard({
		seasonType: 2,
		week: 1,
		dates: seasonYear
	});
	let calendarWeeks = normalizeCalendar(calendarBoard, seasonYear);

	let games = getSeasonSnapshot().seasonYear === seasonYear ? getSeasonSnapshot().games : [];

	const pull = async (seasonType: SeasonType, weekList: number[]) => {
		for (const week of weekList) {
			const board = await client.getScoreboard({ seasonType, week, dates: seasonYear });
			const normalized = normalizeScoreboard(board, { seasonYear, seasonType, week });
			games = mergeGames(games, normalized);
			// Prefer calendar from a response that has one (some weeks omit it)
			const fromBoard = normalizeCalendar(board, seasonYear);
			if (fromBoard.length > calendarWeeks.length) {
				calendarWeeks = fromBoard;
			}
		}
	};

	if (includePreseason) {
		const preWeeks = weeksFromCalendar(calendarWeeks, 1, [...DEFAULT_PRESEASON_WEEKS]);
		await pull(1, preWeeks);
	}

	await pull(2, regularWeeks);

	if (includePostseason) {
		const postWeeks = weeksFromCalendar(calendarWeeks, 3, [...DEFAULT_POSTSEASON_WEEKS]);
		await pull(3, postWeeks);
	}

	const weeks =
		calendarWeeks.length > 0
			? calendarWeeks
			: synthesizeFullCalendar(seasonYear, {
					preseason: includePreseason,
					regularWeeks,
					postseason: includePostseason
				});

	const syncedAt = new Date().toISOString();
	updateSeasonParts({
		seasonYear,
		teams,
		weeks,
		games,
		syncedAt
	});

	return {
		seasonYear,
		teamCount: teams.length,
		weekCount: getSeasonSnapshot().weeks.length,
		gameCount: games.length,
		syncedAt,
		included: {
			preseason: includePreseason,
			regular: true,
			postseason: includePostseason
		}
	};
}

function weeksFromCalendar(
	calendar: WeekMeta[],
	seasonType: SeasonType,
	fallback: number[]
): number[] {
	const fromCal = calendar
		.filter((w) => w.seasonType === seasonType)
		.map((w) => w.week)
		.sort((a, b) => a - b);
	return fromCal.length > 0 ? fromCal : fallback;
}

/** Fallback week list if ESPN omits calendar. */
function synthesizeFullCalendar(
	seasonYear: number,
	opts: { preseason: boolean; regularWeeks: number[]; postseason: boolean }
): WeekMeta[] {
	const weeks: WeekMeta[] = [];

	if (opts.preseason) {
		for (const week of DEFAULT_PRESEASON_WEEKS) {
			weeks.push({
				seasonYear,
				seasonType: 1,
				week,
				label: week === 1 ? 'Hall of Fame / Pre Wk 1' : `Preseason Week ${week}`,
				start: '',
				end: ''
			});
		}
	}

	for (const week of opts.regularWeeks) {
		weeks.push({
			seasonYear,
			seasonType: 2,
			week,
			label: `Week ${week}`,
			start: '',
			end: ''
		});
	}

	if (opts.postseason) {
		const postLabels: Record<number, string> = {
			1: 'Wild Card',
			2: 'Divisional Round',
			3: 'Conference Championship',
			4: 'Pro Bowl',
			5: 'Super Bowl'
		};
		for (const week of DEFAULT_POSTSEASON_WEEKS) {
			weeks.push({
				seasonYear,
				seasonType: 3,
				week,
				label: postLabels[week] ?? `Postseason Week ${week}`,
				start: '',
				end: ''
			});
		}
	}

	return weeks;
}

/** Lighter sync: current week scoreboard only (for live scoring jobs later). */
export async function syncCurrentWeek(
	options: {
		seasonYear?: number;
		seasonType?: SeasonType;
		week?: number;
		client?: EspnClient;
	} = {}
): Promise<SyncResult> {
	const client = options.client ?? new EspnClient();
	const board = await client.getCurrentScoreboard();
	const seasonYear = options.seasonYear ?? board.season?.year ?? new Date().getFullYear();
	const seasonType = (options.seasonType ?? board.season?.type ?? 2) as SeasonType;
	const week = options.week ?? board.week?.number ?? 1;

	const gamesIncoming = normalizeScoreboard(board, { seasonYear, seasonType, week });
	const prev = getSeasonSnapshot();
	const games =
		prev.seasonYear === seasonYear ? mergeGames(prev.games, gamesIncoming) : gamesIncoming;

	const teams = prev.teams.length > 0 ? prev.teams : normalizeTeams(await client.getTeams());

	const weeks =
		prev.weeks.length > 0
			? prev.weeks
			: normalizeCalendar(board, seasonYear).length
				? normalizeCalendar(board, seasonYear)
				: synthesizeFullCalendar(seasonYear, {
						preseason: false,
						regularWeeks: [week],
						postseason: false
					});

	const syncedAt = new Date().toISOString();
	updateSeasonParts({ seasonYear, teams, weeks, games, syncedAt });

	return {
		seasonYear,
		teamCount: teams.length,
		weekCount: weeks.length,
		gameCount: games.length,
		syncedAt,
		included: {
			preseason: seasonType === 1,
			regular: seasonType === 2,
			postseason: seasonType === 3
		}
	};
}
