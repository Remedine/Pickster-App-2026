<script lang="ts">
	let { form } = $props();
</script>

<section class="auth-page">
	<div class="auth-card">
		<h1 class="auth-card__title">Log in</h1>
		<p class="auth-card__lede">
			Memory auth (local). Try <code class="auth-card__code">admin@pickster.local</code> /
			<code class="auth-card__code">admin123</code> or
			<code class="auth-card__code">demo@pickster.local</code> /
			<code class="auth-card__code">demo123</code>.
		</p>

		{#if form?.error}
			<p class="auth-card__error" role="alert">{form.error}</p>
		{/if}

		<form method="POST" class="auth-form">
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
					autocomplete="current-password"
				/>
			</label>
			<button class="btn btn--primary btn--block" type="submit">Log in</button>
		</form>

		<p class="auth-card__footer">
			No account? <a href="/register">Register</a>
		</p>
	</div>
</section>
