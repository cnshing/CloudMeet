/**
 * Availability settings page
 */

import { redirect, fail } from '@sveltejs/kit';
import type { PageServerLoad, Actions } from './$types';
import { getCurrentUser } from '$lib/server/auth';
import { getRulesForScope, parseWeeklyScheduleInput, replaceWeeklyRules } from '$lib/server/availability-rules';

export const load: PageServerLoad = async (event) => {
	const userId = await getCurrentUser(event);

	if (!userId) {
		throw redirect(302, '/auth/login');
	}

	const db = event.platform?.env?.DB;
	if (!db) {
		throw new Error('Database not available');
	}

	// Get existing global availability rules (event-specific rules are managed per event type)
	const rules = await getRulesForScope(db, userId, null);

	// Get user's timezone
	const user = await db
		.prepare('SELECT timezone FROM users WHERE id = ?')
		.bind(userId)
		.first<{ timezone: string | null }>();

	return {
		rules,
		timezone: user?.timezone || 'UTC'
	};
};

export const actions: Actions = {
	save: async (event) => {
		const userId = await getCurrentUser(event);

		if (!userId) {
			throw redirect(302, '/auth/login');
		}

		const db = event.platform?.env?.DB;
		if (!db) {
			return fail(500, { error: 'Database not available' });
		}

		const formData = await event.request.formData();
		const rulesJson = formData.get('rules');
		const timezone = formData.get('timezone');

		if (!rulesJson || typeof rulesJson !== 'string') {
			return fail(400, { error: 'Invalid rules data' });
		}

		const parsed = parseWeeklyScheduleInput(rulesJson);
		if (parsed.error !== undefined) {
			return fail(400, { error: parsed.error });
		}

		try {
			// Update user's timezone if provided
			if (timezone && typeof timezone === 'string') {
				await db
					.prepare('UPDATE users SET timezone = ? WHERE id = ?')
					.bind(timezone, userId)
					.run();
			}

			// Replace global rules only (event_type_id IS NULL)
			await replaceWeeklyRules(db, userId, null, parsed.rules);

			return { success: true };
		} catch (error) {
			console.error('Error saving availability:', error);
			return fail(500, { error: 'Failed to save availability rules' });
		}
	}
};
