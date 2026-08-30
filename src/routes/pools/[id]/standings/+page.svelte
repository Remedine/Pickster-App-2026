<script lang="ts">
	let { data } = $props();

	const tabs = [
		{ id: 'overall', label: 'Overall' },
		{ id: 'pickem', label: 'Pick’em' },
		{ id: 'sixPicks', label: 'Six Picks' },
		{ id: 'weeksWon', label: 'Weeks Won' }
	] as const;

	function placeFor(row: (typeof data.rows)[0], index: number) {
		if (data.tab === 'overall') return row.overallPlace;
		// Dense place by sorted order with ties on score
		const key =
			data.tab === 'pickem'
				? row.pickemTotal
				: data.tab === 'sixPicks'
					? row.sixPicksTotal
					: row.weeksWonTotal;
		const firstWithScore = data.rows.findIndex((r) => {
			const k =
				data.tab === 'pickem'
					? r.pickemTotal
					: data.tab === 'sixPicks'
						? r.sixPicksTotal
						: r.weeksWonTotal;
			return k === key;
		});
		return firstWithScore + 1;
	}
</script>

<section class="standings-page">
	<header class="standings-page__header">
		<p class="standings-page__crumb">
			<a href="/pools">Pools</a>
			·
			<a href={`/pools/${data.pool.id}`}>{data.pool.name}</a>
		</p>
		<h1 class="standings-page__title">Standings</h1>
		<p class="standings-page__meta">
			{data.pool.rulesLabel} ({data.pool.rulesKey}) · {data.summary.members} members ·
			{data.summary.picks} picks · {data.summary.games} games
			{#if data.pool.lastRecalculatedAt}
				· updated {new Date(data.pool.lastRecalculatedAt).toLocaleString()}
			{/if}
		</p>
	</header>

	<nav class="standings-tabs" aria-label="Standings categories">
		{#each tabs as t (t.id)}
			<a
				class="standings-tabs__item"
				class:standings-tabs__item--active={data.tab === t.id}
				href={`/pools/${data.pool.id}/standings?tab=${t.id}`}
			>
				{t.label}
			</a>
		{/each}
	</nav>

	{#if data.tab === 'overall'}
		<p class="standings-page__hint">
			Overall uses golf ranking (1st = 1 pt, 2nd = 2, …). <strong>Lowest overall pts wins.</strong>
			Tiebreaker: total pick’em correct points.
		</p>
	{:else if data.tab === 'pickem'}
		<p class="standings-page__hint">Season pick’em points (higher is better).</p>
	{:else if data.tab === 'sixPicks'}
		<p class="standings-page__hint">
			Six Picks totals from selected teams.
			<a href={data.sixPicksHref}>Set your Six Picks</a>. Scores stay at 0 until those teams play
			(sync the schedule).
		</p>
	{:else}
		<p class="standings-page__hint">
			Weeks Won awards (top scores each completed week). Higher total is better.
		</p>
	{/if}

	{#if data.rows.length === 0}
		<p class="standings-page__empty">No members yet.</p>
	{:else}
		<div class="standings-table-wrap">
			<table class="standings-table">
				<thead>
					<tr>
						<th>Place</th>
						<th>Member</th>
						{#if data.tab === 'overall'}
							<th>Overall pts</th>
							<th>Pick’em</th>
							<th>Six</th>
							<th>Weeks</th>
							<th>Ranks P/S/W</th>
						{:else if data.tab === 'pickem'}
							<th>Points</th>
							<th>Category rank</th>
						{:else if data.tab === 'sixPicks'}
							<th>Points</th>
							<th>Category rank</th>
						{:else}
							<th>Awards</th>
							<th>Category rank</th>
						{/if}
					</tr>
				</thead>
				<tbody>
					{#each data.rows as row, i (row.userId)}
						<tr class:standings-table__row--you={row.isYou}>
							<td>{placeFor(row, i)}</td>
							<td>
								{row.displayName}
								{#if row.isYou}
									<span class="standings-table__you">you</span>
								{/if}
							</td>
							{#if data.tab === 'overall'}
								<td>{row.overallRankPoints}</td>
								<td>{row.pickemTotal}</td>
								<td>{row.sixPicksTotal}</td>
								<td>{row.weeksWonTotal}</td>
								<td>{row.pickemRank}/{row.sixPicksRank}/{row.weeksWonRank}</td>
							{:else if data.tab === 'pickem'}
								<td>{row.pickemTotal}</td>
								<td>{row.pickemRank}</td>
							{:else if data.tab === 'sixPicks'}
								<td>{row.sixPicksTotal}</td>
								<td>{row.sixPicksRank}</td>
							{:else}
								<td>{row.weeksWonTotal}</td>
								<td>{row.weeksWonRank}</td>
							{/if}
						</tr>
					{/each}
				</tbody>
			</table>
		</div>
	{/if}

	{#if data.tab === 'weeksWon' && data.weekWinList.length > 0}
		<section class="standings-page__section">
			<h2 class="standings-page__section-title">Week-by-week awards</h2>
			<ul class="week-win-list">
				{#each data.weekWinList as w (`${w.seasonType}-${w.week}`)}
					<li class="week-win-list__item">
						<span class="week-win-list__week">Week {w.week}</span>
						<span class="week-win-list__winners">
							{#each w.winners as winner, wi (winner.userId)}
								{winner.displayName} ({winner.correctCount}){wi < w.winners.length - 1 ? ', ' : ''}
							{/each}
						</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.tab === 'sixPicks' && data.sixCards.length > 0}
		<section class="standings-page__section">
			<h2 class="standings-page__section-title">Selected teams</h2>
			<ul class="week-win-list">
				{#each data.sixCards as card (card.userId)}
					<li class="week-win-list__item">
						<span class="week-win-list__week">
							{card.displayName}{card.isYou ? ' (you)' : ''}
						</span>
						<span class="week-win-list__winners">{card.teams.map((t) => t.abbr).join(' · ')}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	<div class="standings-page__actions">
		<a class="btn btn--primary" href={`/pools/${data.pool.id}`}>Pool home</a>
		<a class="btn btn--secondary" href={`/pools/${data.pool.id}/week/1?seasonType=2`}>Pick’em</a>
		<a class="btn btn--secondary" href={data.sixPicksHref}>Six Picks</a>
	</div>
</section>
