<script lang="ts">
	let { data } = $props();
</script>

<section class="pools-page">
	<header class="pools-page__header">
		<div>
			<h1 class="pools-page__title">Your pools</h1>
			<p class="pools-page__lede">Private leagues you’re in this season.</p>
		</div>
		<div class="pools-page__actions">
			<a class="btn btn--secondary" href="/pools/join">Join with code</a>
			<a class="btn btn--primary" href="/pools/request">Request a pool</a>
		</div>
	</header>

	{#if data.pools.length === 0}
		<p class="pools-page__empty">
			You’re not in any pools yet. Request one (site admin approves) or join with an invite code.
		</p>
	{:else}
		<ul class="pool-list">
			{#each data.pools as pool (pool.id)}
				<li class="pool-card">
					<a class="pool-card__link" href={`/pools/${pool.id}`}>
						<span class="pool-card__name">{pool.name}</span>
						<span class="pool-card__meta">
							{pool.seasonYear} · {pool.members.length} members · rules
							{pool.rulesId}@{pool.rulesVersion}
						</span>
					</a>
				</li>
			{/each}
		</ul>
	{/if}

	{#if data.myRequests.length > 0}
		<section class="pools-page__requests">
			<h2 class="pools-page__subtitle">Your pool requests</h2>
			<ul class="request-list">
				{#each data.myRequests as req (req.id)}
					<li class="request-list__item">
						<span class="request-list__name">{req.name}</span>
						<span class="request-list__status request-list__status--{req.status}">
							{req.status}
						</span>
						<span class="request-list__meta">{req.seasonYear}</span>
					</li>
				{/each}
			</ul>
		</section>
	{/if}
</section>
