/**
 * Pure pick helpers — lock rules and merge (no I/O).
 */

import type { Game } from './nfl';
import type { PickRecord } from './scoring-engine';

export function isGameLocked(game: Game, now: Date = new Date()): boolean {
	if (game.status === 'in_progress' || game.status === 'final') return true;
	if (game.status === 'cancelled') return true;
	const kickoff = Date.parse(game.kickoff);
	if (Number.isNaN(kickoff)) return false;
	return kickoff <= now.getTime();
}

export function canEditPick(game: Game, now: Date = new Date()): boolean {
	return !isGameLocked(game, now);
}

export type SavePickInput = {
	gameId: string;
	pickedTeamId: string;
};

export type SavePicksResult = {
	saved: PickRecord[];
	rejected: Array<{ gameId: string; reason: string }>;
	picks: PickRecord[]; // full user picks after merge
};

/**
 * Merge user pick submissions into existing picks.
 * Locked games cannot change; attempts are listed in `rejected`.
 * Empty pickedTeamId clears an unlocked pick.
 */
export function mergeUserPicks(options: {
	userId: string;
	existing: PickRecord[];
	games: Game[];
	submissions: SavePickInput[];
	now?: Date;
}): SavePicksResult {
	const now = options.now ?? new Date();
	const gameById = new Map(options.games.map((g) => [g.id, g]));
	const others = options.existing.filter((p) => p.userId !== options.userId);
	const mine = new Map(
		options.existing.filter((p) => p.userId === options.userId).map((p) => [p.gameId, p])
	);

	const saved: PickRecord[] = [];
	const rejected: SavePicksResult['rejected'] = [];

	for (const sub of options.submissions) {
		const game = gameById.get(sub.gameId);
		if (!game) {
			rejected.push({ gameId: sub.gameId, reason: 'Unknown game' });
			continue;
		}

		const teamOk =
			sub.pickedTeamId === '' ||
			sub.pickedTeamId === game.homeTeamId ||
			sub.pickedTeamId === game.awayTeamId;

		if (!teamOk) {
			rejected.push({ gameId: sub.gameId, reason: 'Pick must be home or away team' });
			continue;
		}

		if (isGameLocked(game, now)) {
			rejected.push({ gameId: sub.gameId, reason: 'Game is locked' });
			continue;
		}

		if (sub.pickedTeamId === '') {
			mine.delete(sub.gameId);
			continue;
		}

		const record: PickRecord = {
			userId: options.userId,
			gameId: sub.gameId,
			pickedTeamId: sub.pickedTeamId
		};
		mine.set(sub.gameId, record);
		saved.push(record);
	}

	return {
		saved,
		rejected,
		picks: [...others, ...mine.values()]
	};
}

/** Count correct picks for a user against final games (for week summary). */
export function countCorrectPicks(
	userId: string,
	picks: PickRecord[],
	games: Game[]
): { correct: number; wrong: number; pending: number; totalFinal: number } {
	const pickByGame = new Map(
		picks.filter((p) => p.userId === userId).map((p) => [p.gameId, p.pickedTeamId])
	);

	let correct = 0;
	let wrong = 0;
	let pending = 0;
	let totalFinal = 0;

	for (const g of games) {
		if (g.status === 'cancelled') continue;
		const picked = pickByGame.get(g.id);
		if (g.status !== 'final' || g.isTie) {
			if (g.status !== 'final') pending += 1;
			continue;
		}
		totalFinal += 1;
		if (!picked) {
			wrong += 1; // missed = not correct
			continue;
		}
		if (picked === g.winnerTeamId) correct += 1;
		else wrong += 1;
	}

	return { correct, wrong, pending, totalFinal };
}
