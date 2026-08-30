import { randomBytes } from 'node:crypto';
import { RULE_PACK_2026, type RulePack } from '$lib/domain/scoring-rules';
import type {
	AuthUser,
	PoolMember,
	PoolRecord,
	PoolRequest,
	SessionUser
} from './types';

type StoredUser = AuthUser & { password: string };

const users = new Map<string, StoredUser>();
const sessions = new Map<string, string>(); // token -> userId
const poolRequests = new Map<string, PoolRequest>();
const pools = new Map<string, PoolRecord>();
const members = new Map<string, PoolMember>();

function id(prefix: string) {
	return `${prefix}_${randomBytes(8).toString('hex')}`;
}

function now() {
	return new Date().toISOString();
}

function inviteCode() {
	return randomBytes(4).toString('hex').toUpperCase();
}

/** Seed a site admin for local memory mode. password: admin123 */
function seed() {
	if (users.size > 0) return;
	const adminId = 'user_admin';
	users.set(adminId, {
		id: adminId,
		email: 'admin@pickster.local',
		name: 'Site Admin',
		siteAdmin: true,
		password: 'admin123'
	});
	const demoId = 'user_demo';
	users.set(demoId, {
		id: demoId,
		email: 'demo@pickster.local',
		name: 'Demo User',
		siteAdmin: false,
		password: 'demo123'
	});
}

seed();

export const memoryDb = {
	async register(input: {
		email: string;
		password: string;
		name: string;
	}): Promise<{ user: SessionUser; token: string }> {
		seed();
		const email = input.email.trim().toLowerCase();
		if ([...users.values()].some((u) => u.email === email)) {
			throw new Error('Email already registered');
		}
		if (input.password.length < 6) throw new Error('Password must be at least 6 characters');
		const user: StoredUser = {
			id: id('user'),
			email,
			name: input.name.trim() || email.split('@')[0],
			siteAdmin: false,
			password: input.password
		};
		users.set(user.id, user);
		const token = randomBytes(24).toString('hex');
		sessions.set(token, user.id);
		return { user: publicUser(user), token };
	},

	async login(email: string, password: string): Promise<{ user: SessionUser; token: string }> {
		seed();
		const found = [...users.values()].find(
			(u) => u.email === email.trim().toLowerCase() && u.password === password
		);
		if (!found) throw new Error('Invalid email or password');
		const token = randomBytes(24).toString('hex');
		sessions.set(token, found.id);
		return { user: publicUser(found), token };
	},

	async userFromToken(token: string | undefined): Promise<SessionUser | null> {
		if (!token) return null;
		const userId = sessions.get(token);
		if (!userId) return null;
		const u = users.get(userId);
		return u ? publicUser(u) : null;
	},

	async logout(token: string | undefined): Promise<void> {
		if (token) sessions.delete(token);
	},

	async listPoolRequests(status?: PoolRequest['status']): Promise<PoolRequest[]> {
		let list = [...poolRequests.values()];
		if (status) list = list.filter((r) => r.status === status);
		return list.sort((a, b) => b.createdAt.localeCompare(a.createdAt));
	},

	async createPoolRequest(input: {
		user: SessionUser;
		name: string;
		seasonYear: number;
	}): Promise<PoolRequest> {
		const req: PoolRequest = {
			id: id('preq'),
			userId: input.user.id,
			userName: input.user.name,
			userEmail: input.user.email,
			name: input.name.trim(),
			seasonYear: input.seasonYear,
			status: 'pending',
			createdAt: now(),
			resolvedAt: null,
			poolId: null
		};
		poolRequests.set(req.id, req);
		return { ...req };
	},

	async resolvePoolRequest(
		requestId: string,
		decision: 'approved' | 'denied',
		rules: RulePack = RULE_PACK_2026
	): Promise<{ request: PoolRequest; pool?: PoolRecord }> {
		const req = poolRequests.get(requestId);
		if (!req) throw new Error('Request not found');
		if (req.status !== 'pending') throw new Error('Request already resolved');

		if (decision === 'denied') {
			req.status = 'denied';
			req.resolvedAt = now();
			return { request: { ...req } };
		}

		const pool: PoolRecord = {
			id: id('pool'),
			name: req.name,
			seasonYear: req.seasonYear,
			inviteCode: inviteCode(),
			adminUserId: req.userId,
			rulesId: rules.id,
			rulesVersion: rules.version,
			rulesSnapshot: structuredClone(rules),
			sixPicksDeadline: null,
			isPublic: false,
			createdAt: now(),
			picks: [],
			sixPicks: [],
			playoffByeTeamIds: [],
			weekResults: [],
			scoreEvents: [],
			seasonScores: [],
			lastRecalculatedAt: null
		};
		pools.set(pool.id, pool);

		const member: PoolMember = {
			id: id('pm'),
			poolId: pool.id,
			userId: req.userId,
			displayName: req.userName,
			role: 'admin',
			joinedAt: now()
		};
		members.set(member.id, member);

		req.status = 'approved';
		req.resolvedAt = now();
		req.poolId = pool.id;

		return { request: { ...req }, pool: structuredClone(pool) };
	},

	async listPoolsForUser(userId: string): Promise<PoolRecord[]> {
		const poolIds = new Set(
			[...members.values()].filter((m) => m.userId === userId).map((m) => m.poolId)
		);
		return [...pools.values()]
			.filter((p) => poolIds.has(p.id))
			.map((p) => structuredClone(p));
	},

	async getPool(poolId: string): Promise<PoolRecord | null> {
		const p = pools.get(poolId);
		return p ? structuredClone(p) : null;
	},

	async getPoolByInvite(code: string): Promise<PoolRecord | null> {
		const p = [...pools.values()].find(
			(x) => x.inviteCode.toUpperCase() === code.trim().toUpperCase()
		);
		return p ? structuredClone(p) : null;
	},

	async listMembers(poolId: string): Promise<PoolMember[]> {
		return [...members.values()]
			.filter((m) => m.poolId === poolId)
			.map((m) => ({ ...m }));
	},

	async isMember(poolId: string, userId: string): Promise<boolean> {
		return [...members.values()].some((m) => m.poolId === poolId && m.userId === userId);
	},

	async joinPool(input: {
		poolId: string;
		user: SessionUser;
		displayName?: string;
	}): Promise<PoolMember> {
		if (await this.isMember(input.poolId, input.user.id)) {
			const existing = [...members.values()].find(
				(m) => m.poolId === input.poolId && m.userId === input.user.id
			)!;
			return { ...existing };
		}
		const pool = pools.get(input.poolId);
		if (!pool) throw new Error('Pool not found');
		const member: PoolMember = {
			id: id('pm'),
			poolId: input.poolId,
			userId: input.user.id,
			displayName: input.displayName?.trim() || input.user.name,
			role: pool.adminUserId === input.user.id ? 'admin' : 'member',
			joinedAt: now()
		};
		members.set(member.id, member);
		return { ...member };
	},

	async savePool(pool: PoolRecord): Promise<PoolRecord> {
		pools.set(pool.id, structuredClone(pool));
		return structuredClone(pool);
	},

	async listAllPools(): Promise<PoolRecord[]> {
		return [...pools.values()].map((p) => structuredClone(p));
	},

	async getUserPicks(poolId: string, userId: string) {
		const pool = pools.get(poolId);
		if (!pool) return [];
		return pool.picks.filter((p) => p.userId === userId).map((p) => ({ ...p }));
	}
};

function publicUser(u: StoredUser): SessionUser {
	return {
		id: u.id,
		email: u.email,
		name: u.name,
		siteAdmin: u.siteAdmin
	};
}

export function resetMemoryDbForTests() {
	users.clear();
	sessions.clear();
	poolRequests.clear();
	pools.clear();
	members.clear();
	seed();
}
