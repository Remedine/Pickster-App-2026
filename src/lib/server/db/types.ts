import type { RulePack } from '$lib/domain/scoring-rules';
import type {
	MemberSeasonScore,
	MemberWeekResult,
	PickRecord,
	ScoreEvent,
	SixPicksSelection
} from '$lib/domain/scoring-engine';

export type AuthUser = {
	id: string;
	email: string;
	name: string;
	/** Site admin (approve pools, rule packs) — from PB user.siteAdmin or env list */
	siteAdmin: boolean;
};

export type PoolRequestStatus = 'pending' | 'approved' | 'denied';

export type PoolRequest = {
	id: string;
	userId: string;
	userName: string;
	userEmail: string;
	name: string;
	seasonYear: number;
	status: PoolRequestStatus;
	createdAt: string;
	resolvedAt: string | null;
	poolId: string | null;
};

export type PoolMemberRole = 'admin' | 'member';

export type PoolMember = {
	id: string;
	poolId: string;
	userId: string;
	displayName: string;
	role: PoolMemberRole;
	joinedAt: string;
};

export type PoolRecord = {
	id: string;
	name: string;
	seasonYear: number;
	inviteCode: string;
	adminUserId: string;
	rulesId: string;
	rulesVersion: number;
	rulesSnapshot: RulePack;
	sixPicksDeadline: string | null;
	isPublic: boolean;
	createdAt: string;
	/** Scoring cache (derived; recalculated from picks) */
	picks: PickRecord[];
	sixPicks: SixPicksSelection[];
	playoffByeTeamIds: string[];
	weekResults: MemberWeekResult[];
	scoreEvents: ScoreEvent[];
	seasonScores: MemberSeasonScore[];
	lastRecalculatedAt: string | null;
};

export type SessionUser = AuthUser;
