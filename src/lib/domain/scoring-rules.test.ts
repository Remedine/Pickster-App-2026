import { describe, expect, it } from 'vitest';
import {
	RULE_PACK_2026,
	getRulePack,
	resolveRulePack,
	rulePackKey
} from './scoring-rules';

describe('RulePack 2026', () => {
	it('encodes current Six Picks ladder', () => {
		expect(RULE_PACK_2026.sixPicks.points).toMatchObject({
			regular_win: 2,
			regular_tie: 1,
			playoff_win: 5,
			super_bowl_win: 10,
			playoff_bye: 5
		});
	});

	it('keeps survivor out of overall', () => {
		expect(RULE_PACK_2026.survivor.countsTowardOverall).toBe(false);
		expect(RULE_PACK_2026.overall.categories).not.toContain('survivor');
	});

	it('registers and resolves by id@version', () => {
		const key = rulePackKey(RULE_PACK_2026);
		expect(getRulePack('pickster-default', 2026)?.label).toContain('2026');
		expect(resolveRulePack({ rulesId: 'pickster-default', rulesVersion: 2026 })).toBe(
			RULE_PACK_2026
		);
		expect(key).toBe('pickster-default@2026');
	});

	it('prefers snapshot over registry (year-to-year freeze)', () => {
		const snapshot = {
			...RULE_PACK_2026,
			version: 2099,
			pickem: { ...RULE_PACK_2026.pickem, pointsPerCorrect: 3 }
		};
		const resolved = resolveRulePack({
			rulesSnapshot: snapshot,
			rulesId: 'pickster-default',
			rulesVersion: 2026
		});
		expect(resolved.pickem.pointsPerCorrect).toBe(3);
		expect(resolved.version).toBe(2099);
	});
});
