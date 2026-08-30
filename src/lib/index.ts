/** Public $lib surface — prefer importing from specific modules. */
export type {
	Conference,
	Game,
	GameStatus,
	SeasonSnapshot,
	SeasonType,
	Team,
	WeekMeta
} from './domain/nfl';

export type { RankMethod, RulePack, SixPickEventKind, WeeksWonTiePolicy } from './domain/scoring-rules';
export {
	RULE_PACK_2026,
	RULE_PACKS,
	getRulePack,
	resolveRulePack,
	rulePackKey
} from './domain/scoring-rules';

