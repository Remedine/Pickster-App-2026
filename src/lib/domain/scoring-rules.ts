/**
 * Year-flexible scoring configuration.
 *
 * Principle: UI, picks storage, and ESPN data stay stable.
 * Only a versioned **RulePack** changes how points/ranks are computed.
 *
 * - Bind a pack to each pool at create (or by seasonYear).
 * - Snapshot the pack (or pack id + version) so mid-season tweaks don't rewrite history.
 * - Scoring engine = pure functions: f(events, picks, rules) → totals.
 */

import type { SeasonType } from './nfl';

/** How category place is turned into rank points for Overall. */
export type RankMethod =
	/** 1st=1, 2nd=2, …; ties share place and skip (1,2,2,4). Lower sum wins. */
	| 'competition_golf'
	/** 1st=1, 2nd=2, …; ties share place no skip (1,2,2,3). */
	| 'dense_golf';

export type WeeksWonTiePolicy =
	/** Everyone tied at a top-N threshold gets the award. */
	| 'all_tied_get_point'
	/** Only strict top N by some secondary key (future). */
	| 'break_ties';

export type SixPickEventKind =
	| 'regular_win'
	| 'regular_tie'
	| 'regular_loss'
	| 'playoff_win' // WC through conference championship (not SB)
	| 'super_bowl_win'
	| 'playoff_bye';

/**
 * Full scoring constitution for one season / pool rules version.
 * Prefer adding optional fields with defaults over breaking renames.
 */
export type RulePack = {
	/** Stable id, e.g. "pickster-default" */
	id: string;
	/** Monotonic version for this id, e.g. 2026 */
	version: number;
	/** Human label for admin UI */
	label: string;
	/** Season this pack was authored for (documentation; pools may reuse) */
	seasonYear: number;

	pickem: {
		/** Points per correct winner pick */
		pointsPerCorrect: number;
		/** Wrong or missing pick */
		pointsPerIncorrect: number;
		/** Which ESPN season types are on the pick slate */
		seasonTypes: SeasonType[];
	};

	sixPicks: {
		/** Points awarded when a selected team achieves each event */
		points: Record<SixPickEventKind, number>;
		/**
		 * Bucket recipe (prior-year classification).
		 * Engine + admin tools use this; buckets themselves are data.
		 */
		buckets: {
			/** good | medium | bad × AFC | NFC → six slots */
			conferences: Array<'AFC' | 'NFC'>;
			tiers: Array<'good' | 'medium' | 'bad'>;
			/** Prior year: playoff → good */
			good: 'made_playoffs';
			/** Prior year: winning record, not playoffs → medium */
			medium: 'winning_record_no_playoffs';
			/** Prior year: losing record → bad */
			bad: 'losing_record';
			/** .500 teams: medium | bad | good */
			fiveHundred: 'medium' | 'bad' | 'good';
		};
	};

	weeksWon: {
		/** How many distinct top scores get awards (2 = top two places conceptually) */
		topN: number;
		/** Points granted per award */
		pointsPerAward: number;
		tiePolicy: WeeksWonTiePolicy;
		/** Season types that count toward the weekly pick’em total used for Weeks Won */
		seasonTypes: SeasonType[];
	};

	overall: {
		/** Categories that feed overall (order is display only) */
		categories: Array<'pickem' | 'sixPicks' | 'weeksWon'>;
		rankMethod: RankMethod;
		/** Lower combined rank wins under golf methods */
		lowerIsBetter: true;
		/** Ordered tiebreakers after overall rank sum */
		tiebreakers: Array<'pickem_total' | 'six_picks_total' | 'weeks_won_total' | 'share_place'>;
	};

	survivor: {
		/** Always false for overall in current product; kept explicit */
		countsTowardOverall: false;
		/** Reopen a new round the week after a winner is secured */
		reopenNextWeekAfterWinner: boolean;
	};
};

/** 2026 product rules (current agreed constitution). */
export const RULE_PACK_2026: RulePack = {
	id: 'pickster-default',
	version: 2026,
	label: 'Pickster default 2026',
	seasonYear: 2026,

	pickem: {
		pointsPerCorrect: 1,
		pointsPerIncorrect: 0,
		seasonTypes: [2] // regular only unless pool enables playoffs later
	},

	sixPicks: {
		points: {
			regular_win: 2,
			regular_tie: 1,
			regular_loss: 0,
			playoff_win: 5,
			super_bowl_win: 10,
			playoff_bye: 5
		},
		buckets: {
			conferences: ['AFC', 'NFC'],
			tiers: ['good', 'medium', 'bad'],
			good: 'made_playoffs',
			medium: 'winning_record_no_playoffs',
			bad: 'losing_record',
			fiveHundred: 'medium'
		}
	},

	weeksWon: {
		topN: 2,
		pointsPerAward: 1,
		tiePolicy: 'all_tied_get_point',
		seasonTypes: [2]
	},

	overall: {
		categories: ['pickem', 'sixPicks', 'weeksWon'],
		rankMethod: 'competition_golf',
		lowerIsBetter: true,
		tiebreakers: ['pickem_total', 'share_place']
	},

	survivor: {
		countsTowardOverall: false,
		reopenNextWeekAfterWinner: true
	}
};

/** Registry of known packs shipped with the app. */
export const RULE_PACKS: Record<string, RulePack> = {
	[`${RULE_PACK_2026.id}@${RULE_PACK_2026.version}`]: RULE_PACK_2026
};

export function rulePackKey(pack: Pick<RulePack, 'id' | 'version'>): string {
	return `${pack.id}@${pack.version}`;
}

export function getRulePack(id: string, version: number): RulePack | undefined {
	return RULE_PACKS[rulePackKey({ id, version })];
}

/**
 * Resolve rules for a pool.
 * Prefer an embedded snapshot on the pool; fall back to registry by id/version.
 */
export function resolveRulePack(ref: {
	rulesSnapshot?: RulePack | null;
	rulesId?: string;
	rulesVersion?: number;
}): RulePack {
	if (ref.rulesSnapshot) return ref.rulesSnapshot;
	if (ref.rulesId != null && ref.rulesVersion != null) {
		const found = getRulePack(ref.rulesId, ref.rulesVersion);
		if (found) return found;
	}
	return RULE_PACK_2026;
}
