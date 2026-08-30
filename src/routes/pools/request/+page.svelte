<script lang="ts">
	let { data, form } = $props();
</script>

<section class="auth-page">
	<div class="auth-card">
		<h1 class="auth-card__title">Request a pool</h1>
		<p class="auth-card__lede">
			Site admin will review. If approved, you become the pool admin and get an invite code.
		</p>

		{#if form?.error}
			<p class="auth-card__error" role="alert">{form.error}</p>
		{/if}

		<form method="POST" class="auth-form">
			<label class="auth-field">
				<span class="auth-field__label">Pool name</span>
				<input
					class="auth-field__control"
					type="text"
					name="name"
					required
					value={form?.name ?? ''}
					placeholder="Office Picksters"
				/>
			</label>
			<label class="auth-field">
				<span class="auth-field__label">Season year</span>
				<input
					class="auth-field__control"
					type="number"
					name="seasonYear"
					required
					min="2000"
					value={form?.seasonYear ?? data.defaultYear}
				/>
			</label>
			<button class="btn btn--primary btn--block" type="submit">Submit request</button>
		</form>
		<p class="auth-card__footer"><a href="/pools">Back to pools</a></p>
	</div>
</section>
