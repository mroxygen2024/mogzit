-- SRS 4.2 and 8: rules Prisma cannot express.
CREATE EXTENSION IF NOT EXISTS btree_gist;

-- BOOK-02: no overlapping live bookings for a nanny. Half-open ranges allow back-to-back.
ALTER TABLE bookings ADD CONSTRAINT bookings_no_nanny_overlap
  EXCLUDE USING gist (nanny_id WITH =, tstzrange(start_at, end_at) WITH &&)
  WHERE (status IN ('CONFIRMED', 'IN_PROGRESS', 'COMPLETION_PENDING', 'DISPUTED'));

ALTER TABLE bookings ADD CONSTRAINT bookings_valid CHECK (end_at > start_at AND amount >= 0 AND currency = 'ETB');
ALTER TABLE jobs ADD CONSTRAINT jobs_valid CHECK (end_at > start_at AND budget_min >= 0 AND budget_max >= budget_min AND child_count > 0);
ALTER TABLE offers ADD CONSTRAINT offers_valid CHECK (amount >= 0 AND currency = 'ETB' AND version > 0);
ALTER TABLE payment_records ADD CONSTRAINT payment_records_valid CHECK (claimed_amount > 0 AND currency = 'ETB');
ALTER TABLE reviews ADD CONSTRAINT reviews_rating CHECK (rating BETWEEN 1 AND 5);
ALTER TABLE nanny_profiles ADD CONSTRAINT nanny_profiles_valid CHECK (
  experience_years >= 0 AND max_children > 0 AND review_count >= 0
  AND COALESCE(hourly_rate, 0) >= 0 AND COALESCE(daily_rate, 0) >= 0 AND COALESCE(monthly_rate, 0) >= 0);
ALTER TABLE availability_slots ADD CONSTRAINT availability_slots_valid CHECK (weekday BETWEEN 0 AND 6 AND end_local > start_local);
ALTER TABLE blocks ADD CONSTRAINT blocks_not_self CHECK (blocker_id <> blocked_id);

-- ADMIN-03: audit events are append-only. Retention jobs must use a separate reviewed path.
CREATE FUNCTION reject_audit_change() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN RAISE EXCEPTION 'audit_events is append-only'; END $$;
CREATE TRIGGER audit_events_append_only BEFORE UPDATE OR DELETE ON audit_events
  FOR EACH ROW EXECUTE FUNCTION reject_audit_change();
