-- Add per-event-type custom weekly schedule
-- custom_schedule_enabled: when 1, the event type uses availability_rules rows with
-- event_type_id = <this event type> instead of the global rules (event_type_id IS NULL).
-- OFF by default so existing event types keep using the global schedule.

ALTER TABLE event_types ADD COLUMN custom_schedule_enabled BOOLEAN DEFAULT 0;
CREATE INDEX IF NOT EXISTS idx_availability_rules_event_type ON availability_rules(event_type_id);
