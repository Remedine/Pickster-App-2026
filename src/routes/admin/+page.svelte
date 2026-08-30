<script lang="ts">
	import { invalidateAll } from '$app/navigation';
	import type { RulePack } from '$lib/domain/scoring-rules';

	let { data } = $props();

	let selectedPoolId = $state('');
	let selectedPackKey = $state('pickster-default@2026');
	let busy = $state(false);
	let message = $state<string | null>(null);
	let error = $state<string | null>(null);

	let cloneVersion = $state(2027);
	let cloneLabel = $state('Pickster custom rules');
	let pointsPerCorrect = $state(1);
	let sixWin = $state(2);
	let sixTie = $state(1);
	let sixPlayoff = $state(5);
	let sixSb = $state(10);
	let sixBye = $state(5);

	$effect(() => {
		if (!selectedPoolId && data.pools[0]) {
			selectedPoolId = data.pools[0].id;
		}
	});

	const packOptions = $derived(
		data.packs.map((p) => ({
			key: `${p.id}@${p.version}`,
			id: p.id,
			version: p.version,
			label: p.label
		}))
	);

	const selectedPool = $derived(data.pools.find((p) => p.id === selectedPoolId) ?? data.pools[0]);

	function parsePackKey(key: string): { id: string; version: number } {
		const at = key.lastIndexOf('@');
		return { id: key.slice(0, at), version: Number(key.slice(at + 1)) };
	}

	async function resolveRequest(requestId: string, decision: 'approved' | 'denied') {
		busy = true;
		message = null;
		error = null;
		try {
			const res = await fetch('/api/admin/pool-requests', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({ requestId, decision })
			});
			const body = (await res.json()) as {
				ok?: boolean;
				error?: string;
				pool?: { id: string; name: string; inviteCode: string };
			};
			if (!res.ok || !body.ok) {
				error = body.error ?? `Failed (${res.status})`;
			} else if (decision === 'approved' && body.pool) {
				message = `Approved “${body.pool.name}”. Invite code: ${body.pool.inviteCode}`;
				selectedPoolId = body.pool.id;
				await invalidateAll();
			} else {
				message = 'Request denied.';
				await invalidateAll();
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			busy = false;
		}
	}

	async function applyAndRecalculate() {
		if (!selectedPoolId) {
			error = 'No pool selected. Approve a pool request first.';
			return;
		}
		busy = true;
		message = null;
		error = null;
		try {
			const { id, version } = parsePackKey(selectedPackKey);
			const res = await fetch('/api/admin/recalculate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					poolId: selectedPoolId,
					rulesId: id,
					rulesVersion: version
				})
			});
			const body = (await res.json()) as {
				ok?: boolean;
				error?: string;
				summary?: { games: number; picks: number; rulesKey: string; scoreEvents: number };
			};
			if (!res.ok || !body.ok) {
				error = body.error ?? `Failed (${res.status})`;
			} else {
				message = `Recalculated with ${body.summary?.rulesKey}: ${body.summary?.games} games, ${body.summary?.picks} picks, ${body.summary?.scoreEvents} six-pick events.`;
				await invalidateAll();
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			busy = false;
		}
	}

	async function saveCloneAndApply() {
		if (!selectedPoolId) {
			error = 'No pool selected. Approve a pool request first.';
			return;
		}
		busy = true;
		message = null;
		error = null;
		try {
			const createRes = await fetch('/api/admin/rule-packs', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					action: 'clone',
					fromId: 'pickster-default',
					fromVersion: 2026,
					version: Number(cloneVersion),
					label: cloneLabel,
					overrides: {
						pickem: { pointsPerCorrect: Number(pointsPerCorrect) },
						sixPicks: {
							points: {
								regular_win: Number(sixWin),
								regular_tie: Number(sixTie),
								playoff_win: Number(sixPlayoff),
								super_bowl_win: Number(sixSb),
								playoff_bye: Number(sixBye)
							}
						}
					}
				})
			});
			const created = (await createRes.json()) as {
				ok?: boolean;
				error?: string;
				pack?: RulePack;
			};
			if (!createRes.ok || !created.ok || !created.pack) {
				error = created.error ?? 'Could not save rule pack';
				return;
			}

			const pack = created.pack;
			selectedPackKey = `${pack.id}@${pack.version}`;

			const recRes = await fetch('/api/admin/recalculate', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					poolId: selectedPoolId,
					rules: pack
				})
			});
			const recBody = (await recRes.json()) as {
				ok?: boolean;
				error?: string;
				summary?: { rulesKey: string; games: number; picks: number };
			};
			if (!recRes.ok || !recBody.ok) {
				error = recBody.error ?? 'Pack saved but recalculate failed';
			} else {
				message = `Saved ${pack.label} and recalculated (${recBody.summary?.rulesKey}). Sync ESPN if pick’em is 0.`;
				await invalidateAll();
			}
		} catch (e) {
			error = e instanceof Error ? e.message : 'Request failed';
		} finally {
			busy = false;
		}
	}

	function memberName(userId: string) {
		return selectedPool?.members.find((m) => m.userId === userId)?.displayName ?? userId;
	}
</script>

<section class="admin-page">
	<header class="admin-page__header">
		<h1 class="admin-page__title">Admin</h1>
		<p class="admin-page__lede">
			Approve pool requests, change RulePacks, and recalculate standings.
			{#if data.user}
				Signed in as <strong>{data.user.name}</strong>
				{#if data.user.siteAdmin}(site admin){/if}.
			{:else}
				Log in as <code class="admin-page__code">admin@pickster.local</code> / admin123 for session
				auth (or use ADMIN_SECRET on APIs).
			{/if}
		</p>
	</header>

	{#if message}
		<p class="admin-page__banner admin-page__banner--ok" role="status">{message}</p>
	{/if}
	{#if error}
		<p class="admin-page__banner admin-page__banner--err" role="alert">{error}</p>
	{/if}

	<section class="admin-card admin-card--wide">
		<h2 class="admin-card__title">Pool requests</h2>
		{#if data.pendingRequests.length === 0}
			<p class="admin-card__hint">No pending requests.</p>
		{:else}
			<ul class="request-list">
				{#each data.pendingRequests as req (req.id)}
					<li class="request-list__item request-list__item--row">
						<div>
							<span class="request-list__name">{req.name}</span>
							<span class="request-list__meta">
								{req.seasonYear} · {req.userName} ({req.userEmail})
							</span>
						</div>
						<div class="request-list__actions">
							<button
								class="btn btn--primary btn--sm"
								type="button"
								disabled={busy}
								onclick={() => resolveRequest(req.id, 'approved')}
							>
								Approve
							</button>
							<button
								class="btn btn--secondary btn--sm"
								type="button"
								disabled={busy}
								onclick={() => resolveRequest(req.id, 'denied')}
							>
								Deny
							</button>
						</div>
					</li>
				{/each}
			</ul>
		{/if}
	</section>

	<div class="admin-page__grid">
		<section class="admin-card">
			<h2 class="admin-card__title">Apply existing pack</h2>
			{#if data.pools.length === 0}
				<p class="admin-card__hint">Approve a pool request to enable recalculate.</p>
			{:else}
				<label class="admin-field">
					<span class="admin-field__label">Pool</span>
					<select class="admin-field__control" bind:value={selectedPoolId}>
						{#each data.pools as pool (pool.id)}
							<option value={pool.id}>{pool.name} ({pool.id})</option>
						{/each}
					</select>
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Rule pack</span>
					<select class="admin-field__control" bind:value={selectedPackKey}>
						{#each packOptions as opt (opt.key)}
							<option value={opt.key}>{opt.label} — {opt.key}</option>
						{/each}
					</select>
				</label>
				<button class="btn btn--primary" type="button" disabled={busy} onclick={applyAndRecalculate}>
					{busy ? 'Working…' : 'Apply pack & recalculate'}
				</button>
				{#if selectedPool}
					<p class="admin-card__meta">
						Current: <strong>{selectedPool.rulesLabel}</strong>
						({selectedPool.rulesId}@{selectedPool.rulesVersion}) · pick’em
						{selectedPool.pickemPoints}pt · six-win {selectedPool.sixPicksPoints.regular_win}
						{#if selectedPool.lastRecalculatedAt}
							· last calc {new Date(selectedPool.lastRecalculatedAt).toLocaleString()}
						{/if}
					</p>
				{/if}
			{/if}
		</section>

		<section class="admin-card">
			<h2 class="admin-card__title">Clone pack with new points</h2>
			<p class="admin-card__hint">Creates a new version, freezes it on the pool, and recalculates.</p>
			<label class="admin-field">
				<span class="admin-field__label">Version</span>
				<input class="admin-field__control" type="number" bind:value={cloneVersion} />
			</label>
			<label class="admin-field">
				<span class="admin-field__label">Label</span>
				<input class="admin-field__control" type="text" bind:value={cloneLabel} />
			</label>
			<div class="admin-field-grid">
				<label class="admin-field">
					<span class="admin-field__label">Pick’em correct</span>
					<input class="admin-field__control" type="number" bind:value={pointsPerCorrect} />
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Six · reg win</span>
					<input class="admin-field__control" type="number" bind:value={sixWin} />
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Six · reg tie</span>
					<input class="admin-field__control" type="number" bind:value={sixTie} />
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Six · playoff win</span>
					<input class="admin-field__control" type="number" bind:value={sixPlayoff} />
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Six · Super Bowl</span>
					<input class="admin-field__control" type="number" bind:value={sixSb} />
				</label>
				<label class="admin-field">
					<span class="admin-field__label">Six · playoff bye</span>
					<input class="admin-field__control" type="number" bind:value={sixBye} />
				</label>
			</div>
			<button class="btn btn--secondary" type="button" disabled={busy} onclick={saveCloneAndApply}>
				{busy ? 'Working…' : 'Save pack & recalculate'}
			</button>
		</section>
	</div>

	<section class="admin-card admin-card--wide">
		<h2 class="admin-card__title">Standings preview · {selectedPool?.name ?? '—'}</h2>
		{#if !selectedPool?.seasonScores?.length}
			<p class="admin-card__hint">
				No scores yet. Sync ESPN on <a href="/schedule">/schedule</a>, then recalculate.
			</p>
		{:else}
			<div class="standings-table-wrap">
				<table class="standings-table">
					<thead>
						<tr>
							<th>Place</th>
							<th>Member</th>
							<th>Overall pts</th>
							<th>Pick’em</th>
							<th>Six Picks</th>
							<th>Weeks Won</th>
							<th>Ranks (P/S/W)</th>
						</tr>
					</thead>
					<tbody>
						{#each [...selectedPool.seasonScores].sort((a, b) => a.overallPlace - b.overallPlace || b.pickemTotal - a.pickemTotal) as row (row.userId)}
							<tr>
								<td>{row.overallPlace}</td>
								<td>{memberName(row.userId)}</td>
								<td>{row.overallRankPoints}</td>
								<td>{row.pickemTotal}</td>
								<td>{row.sixPicksTotal}</td>
								<td>{row.weeksWonTotal}</td>
								<td>{row.pickemRank}/{row.sixPicksRank}/{row.weeksWonRank}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>

	<section class="admin-card admin-card--wide">
		<h2 class="admin-card__title">Registered rule packs</h2>
		<ul class="pack-list">
			{#each data.packs as pack (pack.id + String(pack.version))}
				<li class="pack-list__item">
					<strong>{pack.label}</strong>
					<span class="pack-list__key">{pack.id}@{pack.version}</span>
					<span class="pack-list__detail">
						pick’em {pack.pickem.pointsPerCorrect} · six win {pack.sixPicks.points.regular_win} /
						tie {pack.sixPicks.points.regular_tie} / playoff {pack.sixPicks.points.playoff_win} / SB
						{pack.sixPicks.points.super_bowl_win}
					</span>
				</li>
			{/each}
		</ul>
	</section>
</section>
