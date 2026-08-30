/** Normalized NFL domain types (app-owned, not raw ESPN). */

export type Conference = 'AFC' | 'NFC';

export type SeasonType = 1 | 2 | 3 | 4;
// 1=pre, 2=regular, 3=post, 4=off

export type GameStatus = 'scheduled' | 'in_progress' | 'final' | 'cancelled';

export type Team = {
	id: string;
	abbr: string;
	name: string;
	shortName: string;
	conference: Conference;
	logoUrl: string;
};

export type Game = {
	id: string;
	seasonYear: number;
	seasonType: SeasonType;
	week: number;
	name: string;
	shortName: string;
	kickoff: string; // ISO
	homeTeamId: string;
	awayTeamId: string;
	homeScore: number | null;
	awayScore: number | null;
	status: GameStatus;
	winnerTeamId: string | null;
	isTie: boolean;
};

export type WeekMeta = {
	seasonYear: number;
	seasonType: SeasonType;
	week: number;
	label: string;
	start: string;
	end: string;
};

export type SeasonSnapshot = {
	seasonYear: number;
	teams: Team[];
	weeks: WeekMeta[];
	games: Game[];
	syncedAt: string | null;
};
