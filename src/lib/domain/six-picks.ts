/**
 * Six Picks picker + persist helpers.
 *
 * Scoring stays in scoring-engine.ts (SixPicksSelection is just userId + teamIds).
 * This module owns slots, prior-year buckets, deadline lock, and merge.
 */

import { NFL_TEAMS, type NflTeamInfo } from './nfl-teams';
import type { Conference, Game } from './nfl';
import type { SixPicksSelection } from './scoring-engine';
import type { RulePack } from './scoring-rules';

export type SixPickTier = 'good' | 'medium' | 'bad';

export type SixPickSlot = {
	/** Stable form key, e.g. "good-AFC" */
	key: string;
	tier: SixPickTier;
	conference: Conference;
	label: string;
};

export type SixPickClassification = {
	/** Pool season; buckets come from the prior year. */
	seasonYear: number;
	priorYear: number;
	/** True when at least one team earned a tier from prior-year games. */
	classified: boolean;
	/** Prior-year postseason games present (needed for the "good" / made_playoffs bucket). */
	playoffData: boolean;
	/** Prior-year regular-season finals present. */
	recordData: boolean;
	tierByTeam: Record<string, SixPickTier | null>;
	/** Slot key → team ids allowed in that slot. */
	allowedBySlot: Record<string, string[]>;
	/** Slots that fell back to all conference teams (empty classified list). */
	fallbackSlots: string[];
};

const TIER_LABEL: Record<SixPickTier, string> = {
	good: 'Good',
	medium: 'Medium',
	bad: 'Bad'
};

export function sixPickSlots(rules: RulePack): SixPickSlot[] {
	const slots: SixPickSlot[] = [];
	for (const tier of rules.sixPicks.buckets.tiers) {
		for (const conference of rules.sixPicks.buckets.conferences) {
			slots.push({
				key: `${tier}-${conference}`,
				tier,
				conference,
				label: `${TIER_LABEL[tier]} ${conference}`
			});
		}
	}
	return slots;
}

/**
 * Parse a deadline from `<input type="datetime-local">` or an ISO string.
 * Empty → null (clear). Unparseable → 'invalid'.
 */
export function parseDeadlineInput(raw: string): string | null | 'invalid' {
	const trimmed = raw.trim();
	if (!trimmed) return null;

	const isoTry = Date.parse(trimmed);
	if (!Number.isNaN(isoTry)) return new Date(isoTry).toISOString();

	// US-style date + T/space time, e.g. 08/29/2026T12:00
	const us = /^(\d{1,2})\/(\d{1,2})\/(\d{4})[T\s](\d{1,2}):(\d{2})(?::(\d{2}))?$/.exec(trimmed);
	if (us) {
		const month = Number(us[1]);
		const day = Number(us[2]);
		const year = Number(us[3]);
		const hour = Number(us[4]);
		const minute = Number(us[5]);
		const second = Number(us[6] ?? '0');
		const d = new Date(year, month - 1, day, hour, minute, second);
		if (!Number.isNaN(d.getTime())) return d.toISOString();
	}

	return 'invalid';
}

export function isSixPicksLocked(
	deadline: string | null | undefined,
	now: Date = new Date()
): boolean {
	if (!deadline) return false;
	const ms = Date.parse(deadline);
	if (Number.isNaN(ms)) return false;
	return now.getTime() >= ms;
}

function involves(game: Game, teamId: string): boolean {
	return game.homeTeamId === teamId || game.awayTeamId === teamId;
}

/** Pro Bowl is typically ESPN postseason week 4 — not a playoff berth. */
function isPlayoffGame(game: Game): boolean {
	return game.seasonType === 3 && game.week !== 4 && game.status !== 'cancelled';
}

export function teamMadePlayoffs(teamId: string, games: Game[], year: number): boolean {
	return games.some((g) => g.seasonYear === year && isPlayoffGame(g) && involves(g, teamId));
}

export function teamRegularRecord(
	teamId: string,
	games: Game[],
	year: number
): { wins: number; losses: number; ties: number; played: boolean } {
	let wins = 0;
	let losses = 0;
	let ties = 0;
	for (const g of games) {
		if (g.seasonYear !== year || g.seasonType !== 2 || g.status !== 'final') continue;
		if (!involves(g, teamId)) continue;
		if (g.isTie) {
			ties += 1;
			continue;
		}
		if (g.winnerTeamId === teamId) wins += 1;
		else losses += 1;
	}
	return { wins, losses, ties, played: wins + losses + ties > 0 };
}

export function classifyTeamTier(
	teamId: string,
	games: Game[],
	year: number,
	rules: RulePack
): SixPickTier | null {
	const playoffs = teamMadePlayoffs(teamId, games, year);
	const record = teamRegularRecord(teamId, games, year);
	if (!playoffs && !record.played) return null;

	if (playoffs && rules.sixPicks.buckets.good === 'made_playoffs') {
		return 'good';
	}
	if (record.wins > record.losses) return 'medium';
	if (record.wins === record.losses) return rules.sixPicks.buckets.fiveHundred;
	return 'bad';
}

export function classifyPriorYearBuckets(options: {
	rules: RulePack;
	seasonYear: number;
	games: Game[];
	teams?: NflTeamInfo[];
}): SixPickClassification {
	const priorYear = options.seasonYear - 1;
	const teams = options.teams ?? NFL_TEAMS;
	const slots = sixPickSlots(options.rules);

	const priorGames = options.games.filter((g) => g.seasonYear === priorYear);
	const playoffData = priorGames.some((g) => isPlayoffGame(g));
	const recordData = priorGames.some((g) => g.seasonType === 2 && g.status === 'final');

	const tierByTeam: Record<string, SixPickTier | null> = {};
	for (const team of teams) {
		tierByTeam[team.id] = classifyTeamTier(team.id, priorGames, priorYear, options.rules);
	}

	const classified = Object.values(tierByTeam).some((t) => t != null);

	const allowedBySlot: Record<string, string[]> = {};
	const fallbackSlots: string[] = [];

	for (const slot of slots) {
		const classifiedIds = teams
			.filter((t) => t.conference === slot.conference && tierByTeam[t.id] === slot.tier)
			.map((t) => t.id);
		const conferenceIds = teams.filter((t) => t.conference === slot.conference).map((t) => t.id);

		if (classified && classifiedIds.length > 0) {
			allowedBySlot[slot.key] = classifiedIds;
		} else {
			allowedBySlot[slot.key] = conferenceIds;
			fallbackSlots.push(slot.key);
		}
	}

	return {
		seasonYear: options.seasonYear,
		priorYear,
		classified,
		playoffData,
		recordData,
		tierByTeam,
		allowedBySlot,
		fallbackSlots
	};
}

export type MergeSixPicksResult = {
	sixPicks: SixPicksSelection[];
	saved: SixPicksSelection | null;
	locked: boolean;
	rejected: string | null;
};

/**
 * Replace one member's Six Picks. `teamIds` is slot order from sixPickSlots(rules).
 * Other members are left untouched.
 */
export function mergeSixPicks(options: {
	userId: string;
	existing: SixPicksSelection[];
	teamIds: string[];
	slots: SixPickSlot[];
	allowedBySlot: Record<string, string[]>;
	deadline: string | null | undefined;
	now?: Date;
}): MergeSixPicksResult {
	const others = options.existing.filter((s) => s.userId !== options.userId);
	const locked = isSixPicksLocked(options.deadline, options.now);

	if (locked) {
		return {
			sixPicks: options.existing.map((s) => ({ ...s, teamIds: [...s.teamIds] })),
			saved: null,
			locked: true,
			rejected: 'Six Picks are locked'
		};
	}

	const reason = validateSixPickTeamIds(options.teamIds, options.slots, options.allowedBySlot);
	if (reason) {
		return {
			sixPicks: options.existing.map((s) => ({ ...s, teamIds: [...s.teamIds] })),
			saved: null,
			locked: false,
			rejected: reason
		};
	}

	const saved: SixPicksSelection = {
		userId: options.userId,
		teamIds: [...options.teamIds]
	};

	return {
		sixPicks: [...others, saved],
		saved,
		locked: false,
		rejected: null
	};
}

export function validateSixPickTeamIds(
	teamIds: string[],
	slots: SixPickSlot[],
	allowedBySlot: Record<string, string[]>
): string | null {
	if (teamIds.length !== slots.length) {
		return `Pick one team for each of the ${slots.length} slots`;
	}
	if (teamIds.some((id) => !id)) {
		return `Pick one team for each of the ${slots.length} slots`;
	}

	const seen = new Set<string>();
	for (let i = 0; i < slots.length; i++) {
		const teamId = teamIds[i];
		const slot = slots[i];
		const allowed = new Set(allowedBySlot[slot.key] ?? []);
		if (!allowed.has(teamId)) {
			return `${slot.label}: team is not in this bucket`;
		}
		if (seen.has(teamId)) {
			return 'Each team can only be picked once';
		}
		seen.add(teamId);
	}
	return null;
}

export function selectionForUser(sixPicks: SixPicksSelection[], userId: string): string[] {
	return sixPicks.find((s) => s.userId === userId)?.teamIds ?? [];
}
