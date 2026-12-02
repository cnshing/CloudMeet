<script module lang="ts">
	export interface DayAvailability {
		day: number;
		name: string;
		enabled: boolean;
		startTime: string;
		endTime: string;
	}

	export const daysOfWeek = [
		{ id: 0, name: 'Sunday' },
		{ id: 1, name: 'Monday' },
		{ id: 2, name: 'Tuesday' },
		{ id: 3, name: 'Wednesday' },
		{ id: 4, name: 'Thursday' },
		{ id: 5, name: 'Friday' },
		{ id: 6, name: 'Saturday' }
	];

	/** Build editor state from stored availability rules (one range per day). */
	export function buildAvailability(
		rules: Array<{ day_of_week: number; start_time: string; end_time: string }> | undefined
	): DayAvailability[] {
		return daysOfWeek.map((day) => {
			const existingRules = rules?.filter((r) => r.day_of_week === day.id) || [];
			return {
				day: day.id,
				name: day.name,
				enabled: existingRules.length > 0,
				startTime: existingRules[0]?.start_time || '09:00',
				endTime: existingRules[0]?.end_time || '17:00'
			};
		});
	}
</script>

<script lang="ts">
	import { Button } from '$lib/components/ui';

	let {
		availability = $bindable(),
		idPrefix = ''
	}: { availability: DayAvailability[]; idPrefix?: string } = $props();

	function setDefaultHours() {
		availability = availability.map((day) => ({
			...day,
			enabled: day.day >= 1 && day.day <= 5,
			startTime: '09:00',
			endTime: '17:00'
		}));
	}
</script>

<div class="space-y-4">
	{#each availability as day}
		<div class="flex items-center gap-4 p-4 border border-border rounded-lg">
			<div class="flex items-center min-w-[120px]">
				<input
					type="checkbox"
					bind:checked={day.enabled}
					class="h-4 w-4 text-primary rounded border-border-medium"
					id="{idPrefix}day-{day.day}"
				/>
				<label for="{idPrefix}day-{day.day}" class="ml-2 font-medium text-foreground">
					{day.name}
				</label>
			</div>
			{#if day.enabled}
				<div class="flex items-center gap-2 flex-1">
					<input type="time" bind:value={day.startTime} class="px-3 py-2 border border-border-medium rounded-md text-sm" />
					<span class="text-muted-foreground">to</span>
					<input type="time" bind:value={day.endTime} class="px-3 py-2 border border-border-medium rounded-md text-sm" />
				</div>
			{:else}
				<span class="text-subtle-foreground text-sm">Unavailable</span>
			{/if}
		</div>
	{/each}
</div>

<div class="mt-4">
	<Button type="button" onclick={setDefaultHours} variant="outline">
		Set Default Hours (Mon-Fri, 9-5)
	</Button>
</div>
