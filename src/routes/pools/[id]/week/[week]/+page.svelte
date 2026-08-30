<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	// Local UI state mirrors server picks so buttons feel instant before save
	let selections = $state<Record<string, string>>({});

	$effect(() => {
		const next: Record<string, string> = {};
		for (const g of data.games) {
			if (g.myPickTeamId) next[g.id] = g.myPickTeamId;
		}
		selections = next;
	});

	function selectTeam(gameId: string, teamId: string, locked: boolean) {
		if (locked) return;
		selections = { ...selections, [gameId]: teamId };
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

	function statusText(g: (typeof data.games)[0]) {
		if (g.status === 'final' && g.isTie) return 'Final · Tie';
		if (g.status === 'final') return 'Final';
		if (g.status === 'in_progress') return 'Live';
		if (g.status === 'cancelled') return 'Cancelled';
		if (g.locked) return 'Locked';
		return 'Open';
	}

	let saving = $state(false);
</script>

<section class="pickem-page">
	<header class="pickem-page__header">
		<p class="pickem-page__crumb">
			<a href="/pools">Pools</a>
			·
			<a href={`/pools/${data.pool.id}`}>{data.pool.name}</a>
		</p>
		<h1 class="pickem-page__title">Week {data.week} picks</h1>
		<p class="pickem-page__meta">
			{data.pool.rulesLabel} · {data.pool.pointsPerCorrect} pt per correct · open
			{data.progress.pickedOpen}/{data.progress.openCount} picked
			{#if data.summary.totalFinal > 0}
				· this week {data.summary.correct}/{data.summary.totalFinal} correct
			{/if}
		</p>
	</header>

	{#if data.weeks.length > 0}
		<nav class="week-nav" aria-label="Pick’em weeks">
			{#each data.weeks as w (w.week)}
				<a
					class="week-nav__item"
					class:week-nav__item--active={w.week === data.week}
					href={`/pools/${data.pool.id}/week/${w.week}?seasonType=${data.seasonType}`}
				>
					{w.label}
				</a>
			{/each}
		</nav>
	{/if}

	{#if form?.error}
		<p class="pickem-page__banner pickem-page__banner--err" role="alert">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="pickem-page__banner pickem-page__banner--ok" role="status">
			Saved {form.saved} pick{form.saved === 1 ? '' : 's'}.
			{#if form.rejected?.length}
				{form.rejected.length} locked/rejected.
			{/if}
		</p>
	{/if}

	{#if data.syncedHint}
		<p class="pickem-page__banner">
			No games for this week in cache.
			<a href="/schedule">Sync ESPN schedule</a>
			first (use season year {data.pool.seasonYear} if possible).
		</p>
	{:else}
		<form
			method="POST"
			action="?/save"
			class="pickem-form"
			use:enhance={() => {
				saving = true;
				return async ({ update }) => {
					await update();
					saving = false;
				};
			}}
		>
			<ul class="pick-list">
				{#each data.games as g (g.id)}
					<li
						class="pick-card"
						class:pick-card--locked={g.locked}
						class:pick-card--correct={g.result === 'correct'}
						class:pick-card--wrong={g.result === 'wrong'}
						class:pick-card--live={g.status === 'in_progress'}
					>
						<div class="pick-card__meta">
							<span class="pick-card__kickoff">{formatKickoff(g.kickoff)}</span>
							<span class="pick-card__status">{statusText(g)}</span>
						</div>

						<input type="hidden" name={`pick_${g.id}`} value={selections[g.id] ?? ''} />

						<div class="pick-card__matchup" role="group" aria-label={g.shortName}>
							<button
								type="button"
								class="pick-card__team"
								class:pick-card__team--selected={selections[g.id] === g.awayTeamId}
								class:pick-card__team--winner={g.winnerTeamId === g.awayTeamId}
								disabled={g.locked}
								onclick={() => selectTeam(g.id, g.awayTeamId, g.locked)}
							>
								{#if g.away?.logoUrl}
									<img
										class="pick-card__logo"
										src={g.away.logoUrl}
										alt=""
										width="40"
										height="40"
									/>
								{/if}
								<span class="pick-card__abbr">{g.away?.abbr ?? g.awayTeamId}</span>
								<span class="pick-card__score">{g.awayScore ?? '—'}</span>
							</button>

							<button
								type="button"
								class="pick-card__team"
								class:pick-card__team--selected={selections[g.id] === g.homeTeamId}
								class:pick-card__team--winner={g.winnerTeamId === g.homeTeamId}
								disabled={g.locked}
								onclick={() => selectTeam(g.id, g.homeTeamId, g.locked)}
							>
								{#if g.home?.logoUrl}
									<img
										class="pick-card__logo"
										src={g.home.logoUrl}
										alt=""
										width="40"
										height="40"
									/>
								{/if}
								<span class="pick-card__abbr">{g.home?.abbr ?? g.homeTeamId}</span>
								<span class="pick-card__score">{g.homeScore ?? '—'}</span>
							</button>
						</div>

						<p class="pick-card__name">
							{g.shortName}
							{#if g.result === 'correct'}
								<span class="pick-card__result">Correct</span>
							{:else if g.result === 'wrong'}
								<span class="pick-card__result pick-card__result--wrong">Wrong / missed</span>
							{/if}
						</p>
					</li>
				{/each}
			</ul>

			<div class="pickem-form__bar">
				<p class="pickem-form__hint">
					Picks lock at each game’s kickoff. Locked games can’t be changed.
				</p>
				<button class="btn btn--primary btn--lg" type="submit" disabled={saving || data.progress.openCount === 0}>
					{saving ? 'Saving…' : 'Save picks'}
				</button>
			</div>
		</form>
	{/if}
</section>
