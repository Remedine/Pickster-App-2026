/**
 * Data access layer.
 *
 * AUTH_MODE / backend:
 * - `memory` (default): in-process store — works offline, good for local UI/dev
 * - `pocketbase`: real PocketBase (set PUBLIC_POCKETBASE_URL + run PB)
 *
 * Phase 2 ships memory fully; PocketBase collections/schema are ready to wire
 * when you stand up a PB instance (see pocketbase/README.md).
 */

import { env } from '$env/dynamic/private';
import { env as publicEnv } from '$env/dynamic/public';
import { memoryDb } from './memory';

export type DbBackend = 'memory' | 'pocketbase';

export function getBackend(): DbBackend {
	const mode = (env.AUTH_MODE ?? 'memory').toLowerCase();
	if (mode === 'pocketbase' && publicEnv.PUBLIC_POCKETBASE_URL) return 'pocketbase';
	return 'memory';
}

/** Active DB — memory for now; PB methods throw until collections are migrated. */
export const db = memoryDb;

export { memoryDb };
export type * from './types';
