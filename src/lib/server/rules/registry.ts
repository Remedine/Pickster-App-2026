import {
	RULE_PACK_2026,
	rulePackKey,
	type RulePack
} from '$lib/domain/scoring-rules';

/** Runtime registry: shipped packs + admin-created variants (process memory until PocketBase). */
const customPacks = new Map<string, RulePack>();

function shipped(): Map<string, RulePack> {
	const m = new Map<string, RulePack>();
	m.set(rulePackKey(RULE_PACK_2026), structuredClone(RULE_PACK_2026));
	return m;
}

export function listRulePacks(): RulePack[] {
	const all = shipped();
	for (const [k, v] of customPacks) all.set(k, v);
	return [...all.values()].sort((a, b) => {
		if (a.id !== b.id) return a.id.localeCompare(b.id);
		return b.version - a.version;
	});
}

export function getRegisteredRulePack(id: string, version: number): RulePack | undefined {
	const key = rulePackKey({ id, version });
	if (customPacks.has(key)) return structuredClone(customPacks.get(key)!);
	if (key === rulePackKey(RULE_PACK_2026)) return structuredClone(RULE_PACK_2026);
	return undefined;
}

export function upsertRulePack(pack: RulePack): RulePack {
	const key = rulePackKey(pack);
	// Protect exact shipped 2026 from overwrite — save as new version instead
	if (key === rulePackKey(RULE_PACK_2026)) {
		throw new Error(
			'Cannot overwrite shipped pickster-default@2026. Save as a new version number.'
		);
	}
	const copy = structuredClone(pack);
	customPacks.set(key, copy);
	return structuredClone(copy);
}

export function cloneRulePack(
	source: RulePack,
	overrides: Partial<Pick<RulePack, 'id' | 'version' | 'label' | 'seasonYear'>> & {
		pickem?: Partial<RulePack['pickem']>;
		sixPicks?: {
			points?: Partial<RulePack['sixPicks']['points']>;
			buckets?: Partial<RulePack['sixPicks']['buckets']>;
		};
		weeksWon?: Partial<RulePack['weeksWon']>;
	} = {}
): RulePack {
	return {
		...structuredClone(source),
		id: overrides.id ?? source.id,
		version: overrides.version ?? source.version + 1,
		label: overrides.label ?? `${source.label} (copy)`,
		seasonYear: overrides.seasonYear ?? source.seasonYear,
		pickem: { ...source.pickem, ...overrides.pickem },
		sixPicks: {
			points: { ...source.sixPicks.points, ...overrides.sixPicks?.points },
			buckets: { ...source.sixPicks.buckets, ...overrides.sixPicks?.buckets }
		},
		weeksWon: { ...source.weeksWon, ...overrides.weeksWon },
		overall: structuredClone(source.overall),
		survivor: structuredClone(source.survivor)
	};
}

export function clearCustomRulePacks(): void {
	customPacks.clear();
}
