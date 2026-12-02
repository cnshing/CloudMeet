/**
 * Weekly availability rules helper
 *
 * availability_rules rows with event_type_id IS NULL form the global weekly schedule.
 * Rows with event_type_id set belong to a single event type and are only used when
 * that event type has custom_schedule_enabled = 1.
 */

export interface WeeklyRule {
	day_of_week: number;
	start_time: string;
	end_time: string;
}

export interface EventTypeScheduleRow {
	id: string;
	custom_schedule_enabled: number | boolean | null;
}

/** Rules for an explicit scope: an event type id, or null for the global schedule. */
export async function getRulesForScope(
	db: D1Database,
	userId: string,
	eventTypeId: string | null,
	dayOfWeek?: number
): Promise<WeeklyRule[]> {
	const conditions = ['user_id = ?', eventTypeId ? 'event_type_id = ?' : 'event_type_id IS NULL'];
	const params: (string | number)[] = [userId];
	if (eventTypeId) params.push(eventTypeId);
	if (dayOfWeek !== undefined) {
		conditions.push('day_of_week = ?');
		params.push(dayOfWeek);
	}

	const result = await db
		.prepare(
			`SELECT day_of_week, start_time, end_time
			FROM availability_rules
			WHERE ${conditions.join(' AND ')}
			ORDER BY day_of_week, start_time`
		)
		.bind(...params)
		.all<WeeklyRule>();

	return result.results || [];
}

/** Rules that apply to an event type: its own schedule if enabled, otherwise the global one. */
export function getWeeklyRules(
	db: D1Database,
	userId: string,
	eventType: EventTypeScheduleRow,
	dayOfWeek?: number
): Promise<WeeklyRule[]> {
	const scope = eventType.custom_schedule_enabled ? eventType.id : null;
	return getRulesForScope(db, userId, scope, dayOfWeek);
}

// HH:MM, optionally with :SS (some browsers/older rows include seconds)
const TIME_RE = /^([01]\d|2[0-3]):[0-5]\d(:[0-5]\d)?$/;

/**
 * Parse and validate the JSON payload posted by WeeklyScheduleEditor.
 * Returns only the enabled days, or an error message.
 */
export function parseWeeklyScheduleInput(
	json: string
): { rules: WeeklyRule[]; error?: undefined } | { rules?: undefined; error: string } {
	let raw: unknown;
	try {
		raw = JSON.parse(json);
	} catch {
		return { error: 'Invalid schedule data' };
	}
	if (!Array.isArray(raw)) {
		return { error: 'Invalid schedule data' };
	}

	const rules: WeeklyRule[] = [];
	for (const entry of raw) {
		if (!entry || typeof entry !== 'object' || !entry.enabled) continue;
		const { day, startTime, endTime } = entry as { day: unknown; startTime: unknown; endTime: unknown };
		if (typeof day !== 'number' || !Number.isInteger(day) || day < 0 || day > 6) {
			return { error: 'Invalid day in schedule' };
		}
		if (typeof startTime !== 'string' || typeof endTime !== 'string' || !TIME_RE.test(startTime) || !TIME_RE.test(endTime)) {
			return { error: 'Times must be in HH:MM format' };
		}
		if (startTime >= endTime) {
			return { error: 'Start time must be before end time' };
		}
		rules.push({ day_of_week: day, start_time: startTime, end_time: endTime });
	}

	return { rules };
}

/** Atomically replace all rules in a scope (event type id, or null for global). */
export async function replaceWeeklyRules(
	db: D1Database,
	userId: string,
	eventTypeId: string | null,
	rules: WeeklyRule[]
): Promise<void> {
	const del = eventTypeId
		? db.prepare('DELETE FROM availability_rules WHERE user_id = ? AND event_type_id = ?').bind(userId, eventTypeId)
		: db.prepare('DELETE FROM availability_rules WHERE user_id = ? AND event_type_id IS NULL').bind(userId);

	const inserts = rules.map((rule) =>
		db
			.prepare(
				`INSERT INTO availability_rules (user_id, event_type_id, day_of_week, start_time, end_time)
				VALUES (?, ?, ?, ?, ?)`
			)
			.bind(userId, eventTypeId, rule.day_of_week, rule.start_time, rule.end_time)
	);

	await db.batch([del, ...inserts]);
}
