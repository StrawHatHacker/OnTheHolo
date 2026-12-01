<script lang="ts">
	import type { SessionWithUser } from '#lib/types.ts';
	import { Input } from '#lib/components/ui/input/index.js';
	import { Label } from '#lib/components/ui/label/index.js';
	import { Button } from '#lib/components/ui/button/index.js';
	import { CError, DateHelper, genericRequest, handleRequestError } from '#lib/utils.ts';
	import { invalidateAll } from '$app/navigation';
	import { toast } from 'svelte-sonner';
	import { Separator } from '#lib/components/ui/separator/index.js';
	import { VerifyHuman } from '#lib/components/ui/verify-human/index.js';
	import { Switch } from '#lib/components/ui/switch/index.js';

	let { session }: { session: SessionWithUser } = $props();

	// State
	let loading = $state(false);

	// Email state
	let newEmail = $state(''),
		emailDisabled = $state(true);

	// Password state
	let newPassword = $state(''),
		passwordDisabled = $state(true);

	// Delete account state
	let deleteAccountStep = $state<1 | 2>(1),
		isDeleteAccountCaptchaVerified = $state(false),
		reEnteredPassword = $state(''),
		deleteAllTraces = $state(false);

	$effect(() => {
		newEmail = session?.user.email || '';

		return () => {
			newEmail = '';
			newPassword = '';
			deleteAccountStep = 1;
			isDeleteAccountCaptchaVerified = false;
		};
	});

	const onSubmitEmail = async () => {
		if (newEmail === session?.user.email) return;

		try {
			loading = true;
			await genericRequest('/api/user/account/email', {
				method: 'PUT',
				body: JSON.stringify({ email: newEmail }),
			});

			emailDisabled = true;
			toast.success('Email edited successfully');

			// InvalidateAll reruns the load function, fetching the updated session
			invalidateAll();
		} catch (e) {
			handleRequestError(e);
		} finally {
			loading = false;
		}
	};

	const onSubmitPassword = async () => {
		try {
			loading = true;

			await genericRequest('/api/user/account/password', {
				method: 'PUT',
				body: JSON.stringify({ password: newPassword }),
			});

			passwordDisabled = true;
			toast.success('Password edited successfully');

			// InvalidateAll reruns the load function,
			// The load function will fail because the session token is invalid
			// And the user will be redirected to the login page
			invalidateAll();
		} catch (e) {
			handleRequestError(e);
		} finally {
			loading = false;
		}
	};

	const onDeleteAccount = async () => {
		try {
			if (!isDeleteAccountCaptchaVerified) throw new CError(400, 'Captcha not verified');

			loading = true;

			await genericRequest('/api/user/account', {
				method: 'DELETE',
				body: JSON.stringify({
					password: reEnteredPassword,
					deleteAllTraces,
				}),
			});

			toast.success('Account deleted successfully');

			// InvalidateAll reruns the load function,
			// The load function will fail because the session token is invalid
			// And the user will be redirected to the login page
			invalidateAll();
		} catch (e) {
			handleRequestError(e);
		} finally {
			loading = false;
		}
	};

	const resetDeleteAccountForm = () => {
		deleteAccountStep = 1;
		isDeleteAccountCaptchaVerified = false;
		reEnteredPassword = '';
		deleteAllTraces = false;
	};
</script>

<section aria-labelledby="account-settings" class="w-full">
	<h2 id="account-settings" class="text-lg font-bold">Account</h2>

	<div class="mt-8 flex flex-col gap-4">
		{#if session?.user}
			<div>
				<p>
					Account ID:
					<span class="text-muted-foreground">{session.user.id}</span>
				</p>
				<p>
					Account created on:
					<span class="text-muted-foreground">
						{DateHelper.toReadable(new Date(session.user.created_at))}
					</span>
				</p>
			</div>
		{/if}

		<div class="flex flex-col gap-1">
			<div class="flex items-center justify-between">
				<Label for="email">Email</Label>
				<button
					class="text-sm text-muted-foreground hover:underline"
					onclick={() => ((emailDisabled = !emailDisabled), (newEmail = session?.user.email || ''))}
					disabled={loading}
				>
					{emailDisabled ? 'Edit' : 'Cancel'}
				</button>
			</div>
			<Input id="email" class="w-full" bind:value={newEmail} disabled={emailDisabled || loading} />
			{#if !emailDisabled}
				<Button
					disabled={emailDisabled || loading || newEmail === session?.user.email}
					class="ml-auto w-fit"
					onclick={onSubmitEmail}
				>
					Edit email
				</Button>
			{/if}
		</div>
		<div class="flex flex-col gap-1">
			<div class="flex items-center justify-between">
				<Label for="password">Password</Label>
				<button
					class="text-sm text-muted-foreground hover:underline"
					onclick={() => ((passwordDisabled = !passwordDisabled), (newPassword = ''))}
					disabled={loading}
				>
					{passwordDisabled ? 'Edit' : 'Cancel'}
				</button>
			</div>
			<Input
				id="password"
				class="w-full"
				type="password"
				bind:value={newPassword}
				disabled={passwordDisabled || loading}
			/>
			{#if !passwordDisabled}
				<span class="ml-auto text-sm text-destructive">
					You will be logged out from all devices
				</span>
				<Button
					class="ml-auto w-fit"
					onclick={onSubmitPassword}
					disabled={passwordDisabled || loading}
					{loading}
				>
					Edit password
				</Button>
			{/if}
		</div>
		<Separator class="my-2" />
		<div>
			{#if deleteAccountStep === 1}
				<Button variant="destructive" onclick={() => (deleteAccountStep = 2)}>
					Delete account
				</Button>
			{:else if deleteAccountStep === 2}
				<div class="flex flex-col gap-4">
					<h4 class="text-lg font-bold">Are you sure you want to delete your account?</h4>
					<div class="flex flex-col gap-1">
						<Label for="reenter-password">Re-enter your password</Label>
						<Input
							id="reenter-password"
							class="w-full"
							type="password"
							bind:value={reEnteredPassword}
							disabled={loading}
						/>
					</div>
					<div class="flex items-center gap-2">
						<Label for="delete-all-traces">Delete all traces</Label>
						<Switch id="delete-all-traces" bind:checked={deleteAllTraces} disabled={loading} />
					</div>
					<VerifyHuman bind:verified={isDeleteAccountCaptchaVerified} />
					<div class="flex gap-2">
						<Button
							variant="destructive"
							class="w-fit"
							onclick={onDeleteAccount}
							disabled={loading || !isDeleteAccountCaptchaVerified}
						>
							Delete account
						</Button>
						<Button
							variant="outline"
							class="w-fit"
							onclick={resetDeleteAccountForm}
							disabled={loading}
						>
							Cancel
						</Button>
					</div>
				</div>
			{/if}
		</div>
	</div>
</section>
