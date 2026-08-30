import type { Game, GameStatus, SeasonType, Team, WeekMeta } from '$lib/domain/nfl';
import { conferenceForTeamId } from './conferences';
import type {
	EspnEvent,
	EspnScoreboard,
	EspnStatusType,
	EspnTeamsResponse
} from './types';

export function mapEspnStatus(type: EspnStatusType | undefined): GameStatus {
	const name = type?.name ?? '';
	const state = type?.state ?? '';

	if (name === 'STATUS_CANCELED' || name === 'STATUS_CANCELLED' || name === 'STATUS_POSTPONED') {
		// Treat postponed as scheduled until a new kickoff arrives via resync
		if (name === 'STATUS_POSTPONED') return 'scheduled';
		return 'cancelled';
	}
	if (type?.completed === true || name === 'STATUS_FINAL' || state === 'post') {
		return 'final';
	}
	if (state === 'in' || name.includes('IN_PROGRESS') || name.includes('HALFTIME')) {
		return 'in_progress';
	}
	return 'scheduled';
}

function parseScore(value: string | number | undefined): number | null {
	if (value === undefined || value === null || value === '') return null;
	const n = typeof value === 'number' ? value : Number(value);
	return Number.isFinite(n) ? n : null;
}

export function normalizeTeams(payload: EspnTeamsResponse): Team[] {
	const entries = payload.sports?.[0]?.leagues?.[0]?.teams ?? [];
	return entries.map(({ team }) => {
		const logoUrl =
			team.logos?.[0]?.href ??
			`https://a.espncdn.com/i/teamlogos/nfl/500/${team.abbreviation.toLowerCase()}.png`;
		return {
			id: String(team.id),
			abbr: team.abbreviation,
			name: team.displayName,
			shortName: team.shortDisplayName ?? team.name ?? team.abbreviation,
			conference: conferenceForTeamId(String(team.id)),
			logoUrl
		};
	});
}

export function normalizeCalendar(scoreboard: EspnScoreboard, seasonYear: number): WeekMeta[] {
	const calendar = scoreboard.leagues?.[0]?.calendar ?? [];
	const weeks: WeekMeta[] = [];

	for (const seasonBlock of calendar) {
		const seasonType = Number(seasonBlock.value) as SeasonType;
		if (![1, 2, 3, 4].includes(seasonType)) continue;
		for (const entry of seasonBlock.entries ?? []) {
			weeks.push({
				seasonYear,
				seasonType,
				week: Number(entry.value),
				label: entry.label,
				start: entry.startDate,
				end: entry.endDate
			});
		}
	}

	return weeks;
}

export function normalizeEvent(
	event: EspnEvent,
	defaults: { seasonYear: number; seasonType: SeasonType; week: number }
): Game | null {
	const competition = event.competitions?.[0];
	if (!competition?.competitors?.length) return null;

	const home = competition.competitors.find((c) => c.homeAway === 'home');
	const away = competition.competitors.find((c) => c.homeAway === 'away');
	if (!home || !away) return null;

	const status = mapEspnStatus(event.status?.type ?? competition.status?.type);
	const homeScore = parseScore(home.score);
	const awayScore = parseScore(away.score);

	let winnerTeamId: string | null = null;
	let isTie = false;

	if (status === 'final') {
		if (home.winner === true) winnerTeamId = String(home.team.id);
		else if (away.winner === true) winnerTeamId = String(away.team.id);
		else if (homeScore !== null && awayScore !== null && homeScore === awayScore) {
			isTie = true;
		} else if (home.winner === false && away.winner === false) {
			isTie = true;
		}
	}

	const seasonYear = event.season?.year ?? defaults.seasonYear;
	const seasonType = (event.season?.type ?? defaults.seasonType) as SeasonType;
	const week = event.week?.number ?? defaults.week;

	return {
		id: String(event.id),
		seasonYear,
		seasonType,
		week,
		name: event.name,
		shortName: event.shortName ?? event.name,
		kickoff: competition.date ?? event.date,
		homeTeamId: String(home.team.id),
		awayTeamId: String(away.team.id),
		homeScore,
		awayScore,
		status,
		winnerTeamId,
		isTie
	};
}

export function normalizeScoreboard(
	scoreboard: EspnScoreboard,
	defaults?: { seasonYear?: number; seasonType?: SeasonType; week?: number }
): Game[] {
	const seasonYear = defaults?.seasonYear ?? scoreboard.season?.year ?? new Date().getFullYear();
	const seasonType = (defaults?.seasonType ?? scoreboard.season?.type ?? 2) as SeasonType;
	const week = defaults?.week ?? scoreboard.week?.number ?? 1;

	const games: Game[] = [];
	for (const event of scoreboard.events ?? []) {
		const game = normalizeEvent(event, { seasonYear, seasonType, week });
		if (game) games.push(game);
	}
	return games;
}

/** Merge games by id; newer values win. */
export function mergeGames(existing: Game[], incoming: Game[]): Game[] {
	const map = new Map<string, Game>();
	for (const g of existing) map.set(g.id, g);
	for (const g of incoming) map.set(g.id, g);
	return [...map.values()].sort((a, b) => a.kickoff.localeCompare(b.kickoff));
}
