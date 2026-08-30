import type { Conference } from '$lib/domain/nfl';

/**
 * ESPN team id → conference.
 * Source: stable ESPN NFL franchise ids (site.api teams).
 */
const ESPN_TEAM_CONFERENCE: Record<string, Conference> = {
	'1': 'NFC', // ATL
	'2': 'AFC', // BUF
	'3': 'NFC', // CHI
	'4': 'AFC', // CIN
	'5': 'AFC', // CLE
	'6': 'NFC', // DAL
	'7': 'AFC', // DEN
	'8': 'NFC', // DET
	'9': 'NFC', // GB
	'10': 'AFC', // TEN
	'11': 'AFC', // IND
	'12': 'AFC', // KC
	'13': 'AFC', // LV
	'14': 'NFC', // LAR
	'15': 'AFC', // MIA
	'16': 'NFC', // MIN
	'17': 'AFC', // NE
	'18': 'NFC', // NO
	'19': 'NFC', // NYG
	'20': 'AFC', // NYJ
	'21': 'NFC', // PHI
	'22': 'NFC', // ARI
	'23': 'AFC', // PIT
	'24': 'AFC', // LAC
	'25': 'NFC', // SF
	'26': 'NFC', // SEA
	'27': 'NFC', // TB
	'28': 'NFC', // WSH
	'29': 'NFC', // CAR
	'30': 'AFC', // JAX
	'33': 'AFC', // BAL
	'34': 'AFC' // HOU
};

export function conferenceForTeamId(teamId: string): Conference {
	const conf = ESPN_TEAM_CONFERENCE[teamId];
	if (!conf) {
		// Safe default for unknown/new franchises; admin can correct later
		return 'NFC';
	}
	return conf;
}
