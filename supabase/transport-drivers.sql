-- Already applied on 17 Dec 2026 (migration transport_drivers_and_reminder). Kept for reference.
alter table public.transport_bookings add column if not exists drivers jsonb;
-- Also creates app_settings key 'transport_reminder_token' and function transport_due(p_token).
