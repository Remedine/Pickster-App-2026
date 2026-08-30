import { beforeEach, describe, expect, it } from 'vitest';
import { memoryDb, resetMemoryDbForTests } from './memory';

beforeEach(() => {
	resetMemoryDbForTests();
});

describe('memory auth + pools', () => {
	it('logs in seed admin', async () => {
		const { user, token } = await memoryDb.login('admin@pickster.local', 'admin123');
		expect(user.siteAdmin).toBe(true);
		expect(await memoryDb.userFromToken(token)).toMatchObject({ email: 'admin@pickster.local' });
	});

	it('registers, requests pool, admin approves, join by code', async () => {
		const { user: requester } = await memoryDb.register({
			email: 'sam@example.com',
			password: 'secret1',
			name: 'Sam'
		});

		const req = await memoryDb.createPoolRequest({
			user: requester,
			name: 'Sam’s League',
			seasonYear: 2026
		});
		expect(req.status).toBe('pending');

		const { request, pool } = await memoryDb.resolvePoolRequest(req.id, 'approved');
		expect(request.status).toBe('approved');
		expect(pool?.inviteCode).toBeTruthy();

		const { user: friend } = await memoryDb.register({
			email: 'pal@example.com',
			password: 'secret1',
			name: 'Pal'
		});

		const member = await memoryDb.joinPool({
			poolId: pool!.id,
			user: friend
		});
		expect(member.role).toBe('member');

		const pools = await memoryDb.listPoolsForUser(friend.id);
		expect(pools).toHaveLength(1);
		expect(pools[0].name).toBe('Sam’s League');
	});

	it('persists sixPicks on the pool record', async () => {
		const { user } = await memoryDb.register({
			email: 'six@example.com',
			password: 'secret1',
			name: 'Six'
		});
		const req = await memoryDb.createPoolRequest({
			user,
			name: 'Six League',
			seasonYear: 2026
		});
		const { pool } = await memoryDb.resolvePoolRequest(req.id, 'approved');
		expect(pool?.sixPicks).toEqual([]);

		const saved = await memoryDb.savePool({
			...pool!,
			sixPicks: [{ userId: user.id, teamIds: ['12', '21', '2', '6', '20', '19'] }],
			sixPicksDeadline: '2026-09-07T17:00:00.000Z'
		});
		expect(saved.sixPicks).toEqual([
			{ userId: user.id, teamIds: ['12', '21', '2', '6', '20', '19'] }
		]);
		expect((await memoryDb.getPool(pool!.id))?.sixPicksDeadline).toBe('2026-09-07T17:00:00.000Z');
	});
});
