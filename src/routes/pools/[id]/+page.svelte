<script lang="ts">
	let { data } = $props();
</script>

<section class="pool-home">
	<header class="pool-home__header">
		<p class="pool-home__crumb"><a href="/pools">Pools</a></p>
		<h1 class="pool-home__title">{data.pool.name}</h1>
		<p class="pool-home__meta">
			{data.pool.seasonYear} · {data.pool.rulesLabel} ({data.pool.rulesId}@{data.pool.rulesVersion})
			{#if data.myRole}
				· you are <strong>{data.myRole}</strong>
			{/if}
		</p>
	</header>

	{#if data.pool.inviteCode}
		<div class="pool-home__invite">
			<span class="pool-home__invite-label">Invite code</span>
			<code class="pool-home__invite-code">{data.pool.inviteCode}</code>
			<a class="btn btn--ghost btn--sm" href={`/pools/join?code=${data.pool.inviteCode}`}
				>Share join link</a
			>
		</div>
	{/if}

	<div class="pool-home__actions">
		<a class="btn btn--primary" href={data.pickemHref}>Make picks</a>
		<a class="btn btn--secondary" href={data.sixPicksHref}>Six Picks</a>
		<a class="btn btn--secondary" href={data.standingsHref}>Standings</a>
		<a class="btn btn--secondary" href="/schedule">NFL schedule</a>
		{#if data.myRole === 'admin'}
			<a class="btn btn--secondary" href="/admin">Rules &amp; recalculate</a>
		{/if}
	</div>

	<section class="pool-home__section">
		<h2 class="pool-home__section-title">Members</h2>
		<ul class="member-list">
			{#each data.members as m (m.id)}
				<li class="member-list__item">
					<span class="member-list__name">{m.displayName}</span>
					<span class="member-list__role">{m.role}</span>
				</li>
			{/each}
		</ul>
	</section>

	<section class="pool-home__section">
		<div class="pool-home__section-head">
			<h2 class="pool-home__section-title">Overall standings</h2>
			<a class="btn btn--ghost btn--sm" href={data.standingsHref}>Full boards</a>
		</div>
		{#if data.pool.seasonScores.length === 0}
			<p class="pool-home__empty">
				No scores yet. Sync the schedule, make picks, then open standings (auto-recalculates).
			</p>
		{:else}
			<div class="standings-table-wrap">
				<table class="standings-table">
					<thead>
						<tr>
							<th>Place</th>
							<th>Member</th>
							<th>Overall</th>
							<th>Pick’em</th>
							<th>Six</th>
							<th>Weeks</th>
						</tr>
					</thead>
					<tbody>
						{#each data.pool.seasonScores as row (row.userId)}
							<tr class:standings-table__row--you={row.isYou}>
								<td>{row.overallPlace}</td>
								<td>
									{row.displayName}
									{#if row.isYou}
										<span class="standings-table__you">you</span>
									{/if}
								</td>
								<td>{row.overallRankPoints}</td>
								<td>{row.pickemTotal}</td>
								<td>{row.sixPicksTotal}</td>
								<td>{row.weeksWonTotal}</td>
							</tr>
						{/each}
					</tbody>
				</table>
			</div>
		{/if}
	</section>
</section>
