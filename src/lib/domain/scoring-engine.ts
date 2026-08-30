/**
 * Pure scoring engine — always driven by a RulePack.
 * No I/O; safe to unit test and re-run after admin rule changes.
 */

import type { Game, SeasonType } from './nfl';
import type { RankMethod, RulePack, SixPickEventKind } from './scoring-rules';

export type PickRecord = {
	userId: string;
	gameId: string;
	pickedTeamId: string;
};

export type SixPicksSelection = {
	userId: string;
	/** Exactly the selected team ids (typically 6). */
	teamIds: string[];
};

export type WeekKey = {
	seasonType: SeasonType;
	week: number;
};

export type MemberWeekResult = {
	userId: string;
	seasonType: SeasonType;
	week: number;
	correctCount: number;
	pickemPoints: number;
	weekWonPoints: number;
};

export type MemberSeasonScore = {
	userId: string;
	pickemTotal: number;
	sixPicksTotal: number;
	weeksWonTotal: number;
	pickemRank: number;
	sixPicksRank: number;
	weeksWonRank: number;
	overallRankPoints: number;
	overallPlace: number;
};

export type ScoreEvent = {
	/** Stable id for idempotency: `${userId}:${kind}:${gameId|byeKey}` */
	id: string;
	userId: string;
	kind: SixPickEventKind;
	teamId: string;
	gameId: string | null;
	points: number;
};

export type RecalculateInput = {
	rules: RulePack;
	memberIds: string[];
	games: Game[];
	picks: PickRecord[];
	sixPicks: SixPicksSelection[];
	/** Optional: known playoff bye team ids for the season (first-round bye). */
	playoffByeTeamIds?: string[];
};

export type RecalculateOutput = {
	weekResults: MemberWeekResult[];
	scoreEvents: ScoreEvent[];
	seasonScores: MemberSeasonScore[];
};

export function sixPickPointsForEvent(rules: RulePack, kind: SixPickEventKind): number {
	return rules.sixPicks.points[kind] ?? 0;
}

/** Classify a final game involving a Six Pick team into an event kind. */
export function classifySixPickGameEvent(
	game: Game,
	teamId: string
): SixPickEventKind | null {
	if (game.status !== 'final') return null;
	const involved = game.homeTeamId === teamId || game.awayTeamId === teamId;
	if (!involved) return null;

	if (game.seasonType === 2) {
		if (game.isTie) return 'regular_tie';
		if (game.winnerTeamId === teamId) return 'regular_win';
		return 'regular_loss';
	}

	if (game.seasonType === 3) {
		// Super Bowl is typically week 5 on ESPN post calendar
		const isSuperBowl = game.week === 5;
		if (game.winnerTeamId === teamId) {
			return isSuperBowl ? 'super_bowl_win' : 'playoff_win';
		}
		return null; // playoff losses score 0; no separate kind needed for total
	}

	return null;
}

export function scorePickemForUser(
	userId: string,
	games: Game[],
	picks: PickRecord[],
	rules: RulePack
): { correctCount: number; points: number } {
	const allowed = new Set(rules.pickem.seasonTypes);
	const relevant = games.filter(
		(g) => g.status === 'final' && !g.isTie && allowed.has(g.seasonType)
	);
	const pickByGame = new Map(
		picks.filter((p) => p.userId === userId).map((p) => [p.gameId, p.pickedTeamId])
	);

	let correctCount = 0;
	let points = 0;
	for (const g of relevant) {
		const picked = pickByGame.get(g.id);
		if (picked && g.winnerTeamId && picked === g.winnerTeamId) {
			correctCount += 1;
			points += rules.pickem.pointsPerCorrect;
		} else {
			points += rules.pickem.pointsPerIncorrect;
		}
	}
	return { correctCount, points };
}

export function scorePickemWeek(
	userId: string,
	week: WeekKey,
	games: Game[],
	picks: PickRecord[],
	rules: RulePack
): { correctCount: number; points: number } {
	const weekGames = games.filter(
		(g) => g.seasonType === week.seasonType && g.week === week.week
	);
	return scorePickemForUser(userId, weekGames, picks, rules);
}

/**
 * Top-N week winners with tie expansion.
 * Example topN=2, scores [12,12,11,10] → all three of 12,12,11 if policy all_tied_get_point
 * (everyone at or above the Nth distinct threshold).
 */
export function awardWeekWon(
	memberCorrectCounts: Map<string, number>,
	rules: RulePack
): Map<string, number> {
	const awards = new Map<string, number>();
	if (memberCorrectCounts.size === 0) return awards;

	const sorted = [...memberCorrectCounts.entries()].sort((a, b) => b[1] - a[1]);
	const topN = Math.max(1, rules.weeksWon.topN);
	const points = rules.weeksWon.pointsPerAward;

	if (rules.weeksWon.tiePolicy === 'all_tied_get_point') {
		// Distinct score thresholds in descending order; include all members
		// whose score is >= the Nth distinct score (or all if fewer distinct).
		const distinct = [...new Set(sorted.map(([, c]) => c))];
		const cutoffIndex = Math.min(topN, distinct.length) - 1;
		const cutoff = distinct[cutoffIndex] ?? distinct[distinct.length - 1];
		for (const [userId, count] of sorted) {
			if (count >= cutoff) awards.set(userId, points);
		}
		return awards;
	}

	// break_ties: first topN unique users only (stable by userId)
	for (const [userId] of sorted.slice(0, topN)) {
		awards.set(userId, points);
	}
	return awards;
}

export function rankScores(
	scores: Map<string, number>,
	method: RankMethod,
	/** higher raw score = better place (rank 1) */
	higherIsBetter = true
): Map<string, number> {
	const entries = [...scores.entries()].sort((a, b) => {
		const cmp = higherIsBetter ? b[1] - a[1] : a[1] - b[1];
		if (cmp !== 0) return cmp;
		return a[0].localeCompare(b[0]);
	});

	const ranks = new Map<string, number>();
	if (method === 'dense_golf') {
		let rank = 0;
		let prev: number | null = null;
		for (const [userId, score] of entries) {
			if (prev === null || score !== prev) {
				rank += 1;
				prev = score;
			}
			ranks.set(userId, rank);
		}
		return ranks;
	}

	// competition: 1,2,2,4
	let i = 0;
	while (i < entries.length) {
		const score = entries[i][1];
		let j = i;
		while (j < entries.length && entries[j][1] === score) j += 1;
		const rank = i + 1;
		for (let k = i; k < j; k++) ranks.set(entries[k][0], rank);
		i = j;
	}
	return ranks;
}

export function buildSixPickEvents(
	rules: RulePack,
	sixPicks: SixPicksSelection[],
	games: Game[],
	playoffByeTeamIds: string[] = []
): ScoreEvent[] {
	const events: ScoreEvent[] = [];
	const byeSet = new Set(playoffByeTeamIds);

	for (const sel of sixPicks) {
		const teamSet = new Set(sel.teamIds);
		for (const teamId of teamSet) {
			if (byeSet.has(teamId)) {
				const kind: SixPickEventKind = 'playoff_bye';
				const points = sixPickPointsForEvent(rules, kind);
				if (points !== 0) {
					events.push({
						id: `${sel.userId}:${kind}:${teamId}:bye`,
						userId: sel.userId,
						kind,
						teamId,
						gameId: null,
						points
					});
				}
			}

			for (const game of games) {
				const kind = classifySixPickGameEvent(game, teamId);
				if (!kind) continue;
				const points = sixPickPointsForEvent(rules, kind);
				if (points === 0 && kind === 'regular_loss') continue;
				events.push({
					id: `${sel.userId}:${kind}:${game.id}:${teamId}`,
					userId: sel.userId,
					kind,
					teamId,
					gameId: game.id,
					points
				});
			}
		}
	}

	// Dedupe by id
	const map = new Map<string, ScoreEvent>();
	for (const e of events) map.set(e.id, e);
	return [...map.values()];
}

export function recalculatePool(input: RecalculateInput): RecalculateOutput {
	const { rules, memberIds, games, picks, sixPicks } = input;
	const playoffByeTeamIds = input.playoffByeTeamIds ?? [];

	const weekKeys = uniqueWeeks(
		games.filter((g) => rules.weeksWon.seasonTypes.includes(g.seasonType))
	);

	const weekResults: MemberWeekResult[] = [];

	for (const key of weekKeys) {
		const weekGames = games.filter(
			(g) => g.seasonType === key.seasonType && g.week === key.week
		);
		const allFinal =
			weekGames.length > 0 &&
			weekGames.every((g) => g.status === 'final' || g.status === 'cancelled');

		const correctByUser = new Map<string, number>();
		const pointsByUser = new Map<string, number>();

		for (const userId of memberIds) {
			const { correctCount, points } = scorePickemWeek(
				userId,
				key,
				games,
				picks,
				rules
			);
			correctByUser.set(userId, correctCount);
			pointsByUser.set(userId, points);
		}

		const weekWon =
			allFinal && weekGames.some((g) => g.status === 'final')
				? awardWeekWon(correctByUser, rules)
				: new Map<string, number>();

		for (const userId of memberIds) {
			weekResults.push({
				userId,
				seasonType: key.seasonType,
				week: key.week,
				correctCount: correctByUser.get(userId) ?? 0,
				pickemPoints: pointsByUser.get(userId) ?? 0,
				weekWonPoints: weekWon.get(userId) ?? 0
			});
		}
	}

	const scoreEvents = buildSixPickEvents(rules, sixPicks, games, playoffByeTeamIds);

	const pickemTotals = new Map<string, number>();
	const sixTotals = new Map<string, number>();
	const weeksWonTotals = new Map<string, number>();

	for (const userId of memberIds) {
		pickemTotals.set(userId, 0);
		sixTotals.set(userId, 0);
		weeksWonTotals.set(userId, 0);
	}

	for (const wr of weekResults) {
		pickemTotals.set(wr.userId, (pickemTotals.get(wr.userId) ?? 0) + wr.pickemPoints);
		weeksWonTotals.set(
			wr.userId,
			(weeksWonTotals.get(wr.userId) ?? 0) + wr.weekWonPoints
		);
	}

	for (const ev of scoreEvents) {
		sixTotals.set(ev.userId, (sixTotals.get(ev.userId) ?? 0) + ev.points);
	}

	const pickemRank = rankScores(pickemTotals, rules.overall.rankMethod, true);
	const sixRank = rankScores(sixTotals, rules.overall.rankMethod, true);
	const weeksRank = rankScores(weeksWonTotals, rules.overall.rankMethod, true);

	const overallPoints = new Map<string, number>();
	for (const userId of memberIds) {
		let sum = 0;
		if (rules.overall.categories.includes('pickem')) {
			sum += pickemRank.get(userId) ?? memberIds.length;
		}
		if (rules.overall.categories.includes('sixPicks')) {
			sum += sixRank.get(userId) ?? memberIds.length;
		}
		if (rules.overall.categories.includes('weeksWon')) {
			sum += weeksRank.get(userId) ?? memberIds.length;
		}
		overallPoints.set(userId, sum);
	}

	// Overall place: lower overallRankPoints is better
	const overallPlace = rankScores(overallPoints, rules.overall.rankMethod, false);

	// Apply tiebreakers for display order only when places tie — place map already competition-style on overall points.
	// Further tiebreak on pickem_total is applied by re-sorting place for equal overall points.
	const seasonScores: MemberSeasonScore[] = memberIds.map((userId) => ({
		userId,
		pickemTotal: pickemTotals.get(userId) ?? 0,
		sixPicksTotal: sixTotals.get(userId) ?? 0,
		weeksWonTotal: weeksWonTotals.get(userId) ?? 0,
		pickemRank: pickemRank.get(userId) ?? 0,
		sixPicksRank: sixRank.get(userId) ?? 0,
		weeksWonRank: weeksRank.get(userId) ?? 0,
		overallRankPoints: overallPoints.get(userId) ?? 0,
		overallPlace: overallPlace.get(userId) ?? 0
	}));

	// Refine overallPlace with pickem_total tiebreaker when configured
	if (rules.overall.tiebreakers.includes('pickem_total')) {
		const byOverall = new Map<number, MemberSeasonScore[]>();
		for (const s of seasonScores) {
			const list = byOverall.get(s.overallRankPoints) ?? [];
			list.push(s);
			byOverall.set(s.overallRankPoints, list);
		}
		// Re-assign places in order of overall points, then pickem total
		const ordered = [...seasonScores].sort((a, b) => {
			if (a.overallRankPoints !== b.overallRankPoints) {
				return a.overallRankPoints - b.overallRankPoints;
			}
			if (a.pickemTotal !== b.pickemTotal) return b.pickemTotal - a.pickemTotal;
			return a.userId.localeCompare(b.userId);
		});
		// competition places on the ordered list treating equal overall+pickem as ties
		let i = 0;
		while (i < ordered.length) {
			let j = i;
			while (
				j < ordered.length &&
				ordered[j].overallRankPoints === ordered[i].overallRankPoints &&
				ordered[j].pickemTotal === ordered[i].pickemTotal
			) {
				j += 1;
			}
			const place = i + 1;
			for (let k = i; k < j; k++) ordered[k].overallPlace = place;
			i = j;
		}
	}

	return { weekResults, scoreEvents, seasonScores };
}

function uniqueWeeks(games: Game[]): WeekKey[] {
	const map = new Map<string, WeekKey>();
	for (const g of games) {
		const key = `${g.seasonType}:${g.week}`;
		if (!map.has(key)) map.set(key, { seasonType: g.seasonType, week: g.week });
	}
	return [...map.values()].sort(
		(a, b) => a.seasonType - b.seasonType || a.week - b.week
	);
}
