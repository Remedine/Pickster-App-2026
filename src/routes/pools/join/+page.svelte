<script lang="ts">
	let { data, form } = $props();
</script>

<section class="auth-page">
	<div class="auth-card">
		<h1 class="auth-card__title">Join a pool</h1>
		<p class="auth-card__lede">Enter the invite code from your pool admin.</p>

		{#if form?.error}
			<p class="auth-card__error" role="alert">{form.error}</p>
		{/if}

		<form method="POST" class="auth-form">
			<label class="auth-field">
				<span class="auth-field__label">Invite code</span>
				<input
					class="auth-field__control"
					type="text"
					name="code"
					required
					autocomplete="off"
					value={form?.code ?? data.code}
					placeholder="A1B2C3D4"
				/>
			</label>
			<label class="auth-field">
				<span class="auth-field__label">Display name (optional)</span>
				<input class="auth-field__control" type="text" name="displayName" />
			</label>
			<button class="btn btn--primary btn--block" type="submit">Join pool</button>
		</form>
		<p class="auth-card__footer"><a href="/pools">Back to pools</a></p>
	</div>
</section>
