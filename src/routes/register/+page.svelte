<script lang="ts">
	let { form } = $props();
</script>

<section class="auth-page">
	<div class="auth-card">
		<h1 class="auth-card__title">Create account</h1>
		<p class="auth-card__lede">Join Pickster to request a private pool or accept an invite.</p>

		{#if form?.error}
			<p class="auth-card__error" role="alert">{form.error}</p>
		{/if}

		<form method="POST" class="auth-form">
			<label class="auth-field">
				<span class="auth-field__label">Display name</span>
				<input
					class="auth-field__control"
					type="text"
					name="name"
					autocomplete="name"
					value={form?.name ?? ''}
				/>
			</label>
			<label class="auth-field">
				<span class="auth-field__label">Email</span>
				<input
					class="auth-field__control"
					type="email"
					name="email"
					required
					autocomplete="email"
					value={form?.email ?? ''}
				/>
			</label>
			<label class="auth-field">
				<span class="auth-field__label">Password</span>
				<input
					class="auth-field__control"
					type="password"
					name="password"
					required
					minlength="6"
					autocomplete="new-password"
				/>
			</label>
			<button class="btn btn--primary btn--block" type="submit">Register</button>
		</form>

		<p class="auth-card__footer">
			Already have an account? <a href="/login">Log in</a>
		</p>
	</div>
</section>
