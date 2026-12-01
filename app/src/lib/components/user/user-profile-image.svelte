<script lang="ts">
	import { MEDIA_TYPE } from '#lib/constants.ts';
	import type { User } from '#lib/types.ts';
	import { getMediaUrl, getUserActivityColor } from '#lib/utils.ts';

	let { user, sizeClass = 8 }: { user: User; sizeClass?: number } = $props();
</script>

<div class="relative shrink-0">
	<div
		class="absolute right-[-10%] bottom-[-10%] rounded-full border-2 border-background
    size-{Math.ceil(sizeClass / 2) - 1}  
    {getUserActivityColor(user.activity_status)}"
	></div>
	{#if user.profile_image}
		<img
			src={getMediaUrl(user.profile_image, MEDIA_TYPE.profileImage)}
			alt="profile"
			class="size-{sizeClass} shrink-0 rounded-full object-cover"
		/>
	{:else}
		<div class="size-{sizeClass} shrink-0 rounded-full bg-muted"></div>
	{/if}
</div>
