<script lang="ts">
	import { invalidateAll } from '$app/navigation';

	let { data } = $props();
	let syncing = $state(false);
	let syncMessage = $state<string | null>(null);
	let seasonYearInput = $state(String(new Date().getFullYear()));

	const seasonTypeLabels: Record<number, string> = {
		1: 'Preseason',
		2: 'Regular',
		3: 'Postseason'
	};

	async function runSync() {
		syncing = true;
		syncMessage = null;
		try {
			const res = await fetch('/api/espn/sync', {
				method: 'POST',
				headers: { 'content-type': 'application/json' },
				body: JSON.stringify({
					mode: 'season',
					seasonYear: Number(seasonYearInput)
					// includePreseason + includePostseason default true server-side
				})
			});
			const body = (await res.json()) as {
				ok?: boolean;
				error?: string;
				result?: {
					gameCount: number;
					teamCount: number;
					syncedAt: string;
					included?: { preseason: boolean; regular: boolean; postseason: boolean };
				};
			};
			if (!res.ok || !body.ok) {
				syncMessage = body.error ?? `Sync failed (${res.status})`;
			} else {
				const inc = body.result?.included;
				const parts = [
					inc?.preseason ? 'pre' : null,
					inc?.regular ? 'regular' : null,
					inc?.postseason ? 'post' : null
				]
					.filter(Boolean)
					.join(' + ');
				syncMessage = `Synced ${body.result?.teamCount} teams, ${body.result?.gameCount} games (${parts}).`;
				await invalidateAll();
			}
		} catch (e) {
			syncMessage = e instanceof Error ? e.message : 'Sync failed';
		} finally {
			syncing = false;
		}
	}

	function formatKickoff(iso: string) {
		try {
			return new Intl.DateTimeFormat(undefined, {
				weekday: 'short',
				month: 'short',
				day: 'numeric',
				hour: 'numeric',
				minute: '2-digit'
			}).format(new Date(iso));
		} catch {
			return iso;
		}
	}

	function statusLabel(status: string, isTie: boolean) {
		if (status === 'final' && isTie) return 'Final · Tie';
		if (status === 'final') return 'Final';
		if (status === 'in_progress') return 'Live';
		if (status === 'cancelled') return 'Cancelled';
		return 'Scheduled';
	}

	function weekHref(week: number, seasonType: number) {
		return `/schedule?week=${week}&seasonType=${seasonType}`;
	}
</script>

<section class="schedule-page">
	<header class="schedule-page__header">
		<div class="schedule-page__intro">
			<h1 class="schedule-page__title">NFL schedule</h1>
			<p class="schedule-page__meta">
				{#if data.syncedAt}
					Season {data.seasonYear || '—'} · {data.teamCount} teams · {data.gameCount} games
					(pre {data.counts.preseason} · reg {data.counts.regular} · post {data.counts.postseason}) ·
					last sync {new Date(data.syncedAt).toLocaleString()}
				{:else}
					No data yet — run a sync to pull preseason, regular, and postseason from ESPN (server
					memory until PocketBase).
				{/if}
			</p>
		</div>

		<form
			class="schedule-page__sync"
			onsubmit={(e) => {
				e.preventDefault();
				runSync();
			}}
		>
			<label class="schedule-page__field">
				<span class="schedule-page__field-label">Season year</span>
				<input class="schedule-page__input" type="number" bind:value={seasonYearInput} min="2000" />
			</label>
			<button class="btn btn--primary" type="submit" disabled={syncing}>
				{syncing ? 'Syncing…' : 'Sync from ESPN'}
			</button>
		</form>
	</header>

	{#if syncMessage}
		<p class="schedule-page__banner" role="status">{syncMessage}</p>
	{/if}

	{#if data.availableTypes.length > 0}
		<nav class="season-type-nav" aria-label="Season phase">
			{#each data.availableTypes as type (type)}
				<a
					class="season-type-nav__item"
					class:season-type-nav__item--active={type === data.seasonType}
					href={weekHref(
						data.seasonType === type
							? data.week
							: 1,
						type
					)}
				>
					{seasonTypeLabels[type] ?? `Type ${type}`}
				</a>
			{/each}
		</nav>
	{/if}

	{#if data.weeks.length > 0}
		<nav class="week-nav" aria-label="Weeks">
			{#each data.weeks as w (w.week)}
				<a
					class="week-nav__item"
					class:week-nav__item--active={w.week === data.week}
					href={weekHref(w.week, data.seasonType)}
				>
					{w.label}
				</a>
			{/each}
		</nav>
	{/if}

	<h2 class="schedule-page__week-heading">
		{seasonTypeLabels[data.seasonType] ?? 'Season'} · {data.weeks.find((w) => w.week === data.week)
			?.label ?? `Week ${data.week}`}
	</h2>

	{#if data.games.length === 0}
		<p class="schedule-page__empty">No games for this week in the cache.</p>
	{:else}
		<ul class="game-list">
			{#each data.games as game (game.id)}
				<li
					class="game-card"
					class:game-card--final={game.status === 'final'}
					class:game-card--live={game.status === 'in_progress'}
				>
					<div class="game-card__meta">
						<span class="game-card__kickoff">{formatKickoff(game.kickoff)}</span>
						<span class="game-card__status">{statusLabel(game.status, game.isTie)}</span>
					</div>
					<div class="game-card__matchup">
						<div
							class="game-card__team"
							class:game-card__team--winner={game.winnerTeamId === game.awayTeamId}
						>
							{#if game.away?.logoUrl}
								<img class="game-card__logo" src={game.away.logoUrl} alt="" width="36" height="36" />
							{/if}
							<span class="game-card__abbr">{game.away?.abbr ?? game.awayTeamId}</span>
							<span class="game-card__score">
								{game.awayScore ?? '—'}
							</span>
						</div>
						<div
							class="game-card__team"
							class:game-card__team--winner={game.winnerTeamId === game.homeTeamId}
						>
							{#if game.home?.logoUrl}
								<img class="game-card__logo" src={game.home.logoUrl} alt="" width="36" height="36" />
							{/if}
							<span class="game-card__abbr">{game.home?.abbr ?? game.homeTeamId}</span>
							<span class="game-card__score">
								{game.homeScore ?? '—'}
							</span>
						</div>
					</div>
					<p class="game-card__name">{game.shortName}</p>
				</li>
			{/each}
		</ul>
	{/if}
</section>
