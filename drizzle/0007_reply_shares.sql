ALTER TYPE "public"."share_channel" ADD VALUE 'telegram';--> statement-breakpoint
ALTER TYPE "public"."share_channel" ADD VALUE 'sms';--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "share_code" varchar(12);--> statement-breakpoint
ALTER TABLE "messages" ADD COLUMN "shared_at" timestamp with time zone;--> statement-breakpoint
ALTER TABLE "messages" ADD CONSTRAINT "messages_share_code_unique" UNIQUE("share_code");