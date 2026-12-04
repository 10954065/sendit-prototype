ALTER TABLE "messages" ADD COLUMN "expires_at" timestamp with time zone DEFAULT now() + interval '48 hours';--> statement-breakpoint
CREATE INDEX "messages_expiry_idx" ON "messages" USING btree ("expires_at") WHERE "messages"."expires_at" IS NOT NULL;--> statement-breakpoint
-- Existing messages get a fresh 48 hours from launch (set by the column default above);
-- messages that already have a reply are kept.
UPDATE "messages" SET "expires_at" = NULL WHERE EXISTS (SELECT 1 FROM "answers" a WHERE a."message_id" = "messages"."id");
