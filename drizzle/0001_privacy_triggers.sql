-- Privacy guarantees enforced by the database itself, independent of app code.

-- 1. Consent records are an append-only ledger. They can never be updated, so an
--    "anonymous_forever" choice can never be flipped to "reveal_eligible".
-- 2. A consent record may only exist for a message whose private sender is the
--    same registered user. Guest messages can therefore never become reveal-eligible.
CREATE OR REPLACE FUNCTION enforce_consent_integrity() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'UPDATE' THEN
    RAISE EXCEPTION 'message_consent_records are immutable' USING ERRCODE = 'check_violation';
  END IF;
  IF NOT EXISTS (
    SELECT 1 FROM message_private_senders s
    WHERE s.message_id = NEW.message_id
      AND s.sender_type = 'registered'
      AND s.sender_user_id = NEW.sender_user_id
  ) THEN
    RAISE EXCEPTION 'consent requires the registered sender of this message' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS consent_integrity ON message_consent_records;
--> statement-breakpoint
CREATE TRIGGER consent_integrity
  BEFORE INSERT OR UPDATE ON message_consent_records
  FOR EACH ROW EXECUTE FUNCTION enforce_consent_integrity();
--> statement-breakpoint
-- 3. The sender of a message can never be changed after creation (no re-attribution).
CREATE OR REPLACE FUNCTION enforce_private_sender_immutable() RETURNS trigger AS $$
BEGIN
  -- Allow the retention job to null the ip hash, and FK "set null" on account deletion.
  IF NEW.message_id IS DISTINCT FROM OLD.message_id
     OR NEW.sender_type IS DISTINCT FROM OLD.sender_type
     OR (NEW.sender_user_id IS NOT NULL AND NEW.sender_user_id IS DISTINCT FROM OLD.sender_user_id)
     OR (NEW.ip_hash IS NOT NULL AND NEW.ip_hash IS DISTINCT FROM OLD.ip_hash) THEN
    RAISE EXCEPTION 'message_private_senders rows cannot be re-attributed' USING ERRCODE = 'check_violation';
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;
--> statement-breakpoint
DROP TRIGGER IF EXISTS private_sender_immutable ON message_private_senders;
--> statement-breakpoint
CREATE TRIGGER private_sender_immutable
  BEFORE UPDATE ON message_private_senders
  FOR EACH ROW EXECUTE FUNCTION enforce_private_sender_immutable();
--> statement-breakpoint
-- 4. Trigram index for inbox search.
CREATE EXTENSION IF NOT EXISTS pg_trgm;
--> statement-breakpoint
CREATE INDEX IF NOT EXISTS messages_body_trgm_idx ON messages USING gin (body gin_trgm_ops);
