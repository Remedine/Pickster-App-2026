<script lang="ts">
	import favicon from '$lib/assets/favicon.svg';
	import './layout.css';

	let { data, children } = $props();
</script>

<svelte:head>
	<link rel="icon" href={favicon} />
	<meta name="description" content="Pickster — private NFL pick pools with friends" />
	<title>Pickster</title>
</svelte:head>

<div class="app-shell">
	<header class="app-shell__header">
		<a class="app-shell__brand" href="/">Pickster</a>
		<nav class="app-shell__nav" aria-label="Primary">
			<a class="btn btn--ghost btn--sm" href="/schedule">Schedule</a>
			{#if data.user}
				<a class="btn btn--ghost btn--sm" href="/pools">Pools</a>
				{#if data.user.siteAdmin}
					<a class="btn btn--ghost btn--sm" href="/admin">Admin</a>
				{/if}
				<span class="app-shell__user">{data.user.name}</span>
				<form method="POST" action="/logout">
					<button class="btn btn--secondary btn--sm" type="submit">Log out</button>
				</form>
			{:else}
				<a class="btn btn--ghost btn--sm" href="/login">Log in</a>
				<a class="btn btn--primary btn--sm" href="/register">Register</a>
			{/if}
		</nav>
	</header>

	<main class="app-shell__main">
		{@render children()}
	</main>

	<footer class="app-shell__footer">
		<span>Pickster 2026 · private NFL pick pools</span>
	</footer>
</div>
