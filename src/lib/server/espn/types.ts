/** Partial ESPN response shapes we actually read. */

export type EspnStatusType = {
	id?: string;
	name?: string;
	state?: string;
	completed?: boolean;
	description?: string;
	detail?: string;
	shortDetail?: string;
};

export type EspnCompetitor = {
	id: string;
	homeAway: 'home' | 'away' | string;
	winner?: boolean;
	score?: string | number;
	team: {
		id: string;
		abbreviation: string;
		displayName?: string;
		shortDisplayName?: string;
		logo?: string;
		logos?: { href: string }[];
	};
};

export type EspnCompetition = {
	id?: string;
	date?: string;
	competitors: EspnCompetitor[];
	status?: {
		type?: EspnStatusType;
	};
};

export type EspnEvent = {
	id: string;
	date: string;
	name: string;
	shortName?: string;
	season?: { year?: number; type?: number };
	week?: { number?: number };
	competitions?: EspnCompetition[];
	status?: { type?: EspnStatusType };
};

export type EspnCalendarEntry = {
	label: string;
	alternateLabel?: string;
	detail?: string;
	value: string;
	startDate: string;
	endDate: string;
};

export type EspnCalendarSeason = {
	label: string;
	value: string;
	startDate?: string;
	endDate?: string;
	entries?: EspnCalendarEntry[];
};

export type EspnScoreboard = {
	season?: { year?: number; type?: number };
	week?: { number?: number };
	leagues?: {
		calendar?: EspnCalendarSeason[];
	}[];
	events?: EspnEvent[];
};

export type EspnTeamEntry = {
	team: {
		id: string;
		abbreviation: string;
		displayName: string;
		shortDisplayName?: string;
		name?: string;
		logos?: { href: string }[];
	};
};

export type EspnTeamsResponse = {
	sports?: {
		leagues?: {
			teams?: EspnTeamEntry[];
		}[];
	}[];
};
