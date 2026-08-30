<script lang="ts">
	import { enhance } from '$app/forms';

	let { data, form } = $props();

	let selections = $state<Record<string, string>>({});

	$effect(() => {
		const next: Record<string, string> = {};
		for (const slot of data.slots) {
			if (slot.selectedTeamId) next[slot.key] = slot.selectedTeamId;
		}
		selections = next;
	});

	function selectTeam(slotKey: string, teamId: string) {
		if (!data.canEdit) return;
		const usedElsewhere = Object.entries(selections).some(
			([key, id]) => key !== slotKey && id === teamId
		);
		if (usedElsewhere) return;
		selections = { ...selections, [slotKey]: teamId };
	}

	function toDatetimeLocalValue(iso: string | null) {
		if (!iso) return '';
		const d = new Date(iso);
		if (Number.isNaN(d.getTime())) return '';
		const pad = (n: number) => String(n).padStart(2, '0');
		return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
	}

	function formatDeadline(iso: string) {
		try {
			return new Intl.DateTimeFormat(undefined, {
				dateStyle: 'medium',
				timeStyle: 'short'
			}).format(new Date(iso));
		} catch {
			return iso;
		}
	}

	const pickedCount = $derived(Object.values(selections).filter(Boolean).length);
	let saving = $state(false);
</script>

<section class="six-picks">
	<header class="six-picks__header">
		<p class="six-picks__crumb">
			<a href="/pools">Pools</a>
			·
			<a href={`/pools/${data.pool.id}`}>{data.pool.name}</a>
		</p>
		<h1 class="six-picks__title">Six Picks</h1>
		<p class="six-picks__meta">
			{data.pool.rulesLabel} · one team per bucket (good / medium / bad × AFC / NFC)
			{#if data.pool.sixPicksDeadline}
				· deadline {formatDeadline(data.pool.sixPicksDeadline)}
			{/if}
			· {data.pool.setCount}/{data.pool.memberCount} members set
		</p>
	</header>

	{#if form?.error}
		<p class="six-picks__banner six-picks__banner--err" role="alert">{form.error}</p>
	{/if}
	{#if form?.success}
		<p class="six-picks__banner six-picks__banner--ok" role="status">Six Picks saved.</p>
	{/if}
	{#if form?.deadlineSaved}
		<p class="six-picks__banner six-picks__banner--ok" role="status">Deadline updated.</p>
	{/if}

	{#if data.locked}
		<p class="six-picks__banner">Six Picks are locked. You can still view this card.</p>
	{/if}

	{#if !data.classification.classified}
		<p class="six-picks__banner">
			Prior-year ({data.classification.priorYear}) results are not in the ESPN cache, so each slot
			lists every team in that conference. Sync season {data.classification.priorYear} on
			<a href="/schedule">/schedule</a>
			(regular + postseason) to apply RulePack buckets: playoffs → good, winning record → medium, losing
			record → bad.
		</p>
	{:else if !data.classification.playoffData}
		<p class="six-picks__banner">
			{data.classification.priorYear} regular-season games are cached, but postseason is missing — the
			“good” (made playoffs) bucket may be empty. Sync postseason for
			{data.classification.priorYear} on <a href="/schedule">/schedule</a>.
		</p>
	{/if}

	{#if data.canEdit || data.locked}
		<form
			method="POST"
			action="?/save"
			class="six-picks__form"
			use:enhance={() => {
				saving = true;
				return async ({ update }) => {
					await update();
					saving = false;
				};
			}}
		>
			<div class="six-picks__grid">
				{#each data.slots as slot (slot.key)}
					<section class="six-slot" aria-labelledby={`slot-${slot.key}`}>
						<header class="six-slot__header">
							<h2 class="six-slot__title" id={`slot-${slot.key}`}>{slot.label}</h2>
							<p class="six-slot__count">{slot.teams.length} teams</p>
						</header>
						<input type="hidden" name={`slot_${slot.key}`} value={selections[slot.key] ?? ''} />
						<ul class="six-slot__list">
							{#each slot.teams as team (team.id)}
								<li>
									<button
										type="button"
										class="six-slot__team"
										class:six-slot__team--selected={selections[slot.key] === team.id}
										class:six-slot__team--taken={selections[slot.key] !== team.id &&
											Object.values(selections).includes(team.id)}
										disabled={!data.canEdit}
										onclick={() => selectTeam(slot.key, team.id)}
									>
										<img class="six-slot__logo" src={team.logoUrl} alt="" width="32" height="32" />
										<span class="six-slot__abbr">{team.abbr}</span>
										<span class="six-slot__name">{team.name}</span>
									</button>
								</li>
							{/each}
						</ul>
					</section>
				{/each}
			</div>

			<div class="six-picks__bar">
				<p class="six-picks__hint">
					{pickedCount}/6 slots filled. Picks lock
					{data.pool.sixPicksDeadline
						? `at ${formatDeadline(data.pool.sixPicksDeadline)}`
						: 'when a pool admin sets a deadline'}.
				</p>
				<button
					class="btn btn--primary btn--lg"
					type="submit"
					disabled={saving || !data.canEdit || pickedCount < 6}
				>
					{saving ? 'Saving…' : 'Save Six Picks'}
				</button>
			</div>
		</form>
	{:else}
		<p class="six-picks__banner">Join this pool to set your Six Picks.</p>
	{/if}

	{#if data.cards.length > 0}
		<section class="six-picks__cards">
			<h2 class="six-picks__section-title">Submitted cards</h2>
			<ul class="six-card-list">
				{#each data.cards as card (card.userId)}
					<li class="six-card" class:six-card--you={card.isYou}>
						<p class="six-card__name">
							{card.displayName}
							{#if card.isYou}
								<span class="six-card__you">you</span>
							{/if}
						</p>
						<p class="six-card__teams">
							{card.teams.map((t) => t.abbr).join(' · ')}
						</p>
					</li>
				{/each}
			</ul>
		</section>
	{/if}

	{#if data.isAdmin}
		<form method="POST" action="?/deadline" class="six-picks__deadline">
			<h2 class="six-picks__section-title">Deadline</h2>
			<p class="six-picks__hint">
				Optional. After this time members cannot change Six Picks. Use Lock now or Clear deadline —
				you do not have to edit the date field.
			</p>
			<div class="six-picks__deadline-row">
				<label class="six-picks__deadline-label" for="six-deadline">Lock at</label>
				<input
					id="six-deadline"
					class="six-picks__deadline-input"
					type="datetime-local"
					name="deadline"
					value={toDatetimeLocalValue(data.pool.sixPicksDeadline)}
				/>
				<button class="btn btn--secondary" type="submit">Save deadline</button>
				<button class="btn btn--secondary" type="submit" formaction="?/lockNow">Lock now</button>
				<button class="btn btn--ghost" type="submit" formaction="?/clearDeadline">
					Clear deadline
				</button>
			</div>
		</form>
	{/if}

	<div class="six-picks__actions">
		<a class="btn btn--secondary" href={`/pools/${data.pool.id}`}>Pool home</a>
		<a class="btn btn--secondary" href={data.standingsHref}>Six Picks standings</a>
	</div>
</section>
