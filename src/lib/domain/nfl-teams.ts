/**
 * ESPN franchise ids already used by `src/lib/server/espn/conferences.ts`.
 * Names/abbreviations are the same 32-team roster the app syncs from ESPN —
 * checked in so Six Picks can render without a live teams payload.
 */
import type { Conference } from './nfl';

export type NflTeamInfo = {
	id: string;
	abbr: string;
	name: string;
	conference: Conference;
};

export const NFL_TEAMS: NflTeamInfo[] = [
	{ id: '1', abbr: 'ATL', name: 'Atlanta Falcons', conference: 'NFC' },
	{ id: '2', abbr: 'BUF', name: 'Buffalo Bills', conference: 'AFC' },
	{ id: '3', abbr: 'CHI', name: 'Chicago Bears', conference: 'NFC' },
	{ id: '4', abbr: 'CIN', name: 'Cincinnati Bengals', conference: 'AFC' },
	{ id: '5', abbr: 'CLE', name: 'Cleveland Browns', conference: 'AFC' },
	{ id: '6', abbr: 'DAL', name: 'Dallas Cowboys', conference: 'NFC' },
	{ id: '7', abbr: 'DEN', name: 'Denver Broncos', conference: 'AFC' },
	{ id: '8', abbr: 'DET', name: 'Detroit Lions', conference: 'NFC' },
	{ id: '9', abbr: 'GB', name: 'Green Bay Packers', conference: 'NFC' },
	{ id: '10', abbr: 'TEN', name: 'Tennessee Titans', conference: 'AFC' },
	{ id: '11', abbr: 'IND', name: 'Indianapolis Colts', conference: 'AFC' },
	{ id: '12', abbr: 'KC', name: 'Kansas City Chiefs', conference: 'AFC' },
	{ id: '13', abbr: 'LV', name: 'Las Vegas Raiders', conference: 'AFC' },
	{ id: '14', abbr: 'LAR', name: 'Los Angeles Rams', conference: 'NFC' },
	{ id: '15', abbr: 'MIA', name: 'Miami Dolphins', conference: 'AFC' },
	{ id: '16', abbr: 'MIN', name: 'Minnesota Vikings', conference: 'NFC' },
	{ id: '17', abbr: 'NE', name: 'New England Patriots', conference: 'AFC' },
	{ id: '18', abbr: 'NO', name: 'New Orleans Saints', conference: 'NFC' },
	{ id: '19', abbr: 'NYG', name: 'New York Giants', conference: 'NFC' },
	{ id: '20', abbr: 'NYJ', name: 'New York Jets', conference: 'AFC' },
	{ id: '21', abbr: 'PHI', name: 'Philadelphia Eagles', conference: 'NFC' },
	{ id: '22', abbr: 'ARI', name: 'Arizona Cardinals', conference: 'NFC' },
	{ id: '23', abbr: 'PIT', name: 'Pittsburgh Steelers', conference: 'AFC' },
	{ id: '24', abbr: 'LAC', name: 'Los Angeles Chargers', conference: 'AFC' },
	{ id: '25', abbr: 'SF', name: 'San Francisco 49ers', conference: 'NFC' },
	{ id: '26', abbr: 'SEA', name: 'Seattle Seahawks', conference: 'NFC' },
	{ id: '27', abbr: 'TB', name: 'Tampa Bay Buccaneers', conference: 'NFC' },
	{ id: '28', abbr: 'WSH', name: 'Washington Commanders', conference: 'NFC' },
	{ id: '29', abbr: 'CAR', name: 'Carolina Panthers', conference: 'NFC' },
	{ id: '30', abbr: 'JAX', name: 'Jacksonville Jaguars', conference: 'AFC' },
	{ id: '33', abbr: 'BAL', name: 'Baltimore Ravens', conference: 'AFC' },
	{ id: '34', abbr: 'HOU', name: 'Houston Texans', conference: 'AFC' }
];

const BY_ID = new Map(NFL_TEAMS.map((t) => [t.id, t]));

export function nflTeamById(id: string): NflTeamInfo | undefined {
	return BY_ID.get(id);
}

export function nflTeamLogoUrl(abbr: string): string {
	return `https://a.espncdn.com/i/teamlogos/nfl/500/${abbr.toLowerCase()}.png`;
}
