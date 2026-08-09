CREATE TYPE "public"."valuation_status" AS ENUM('ok', 'unavailable', 'error');--> statement-breakpoint
CREATE TABLE "valuations" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"copy_id" uuid NOT NULL,
	"amount_usd" double precision NOT NULL,
	"currency" text DEFAULT 'USD' NOT NULL,
	"summary" text NOT NULL,
	"sources_json" jsonb NOT NULL,
	"status" "valuation_status" DEFAULT 'ok' NOT NULL,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "valuations" ADD CONSTRAINT "valuations_copy_id_card_copies_id_fk" FOREIGN KEY ("copy_id") REFERENCES "public"."card_copies"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "valuations_copy_id_idx" ON "valuations" USING btree ("copy_id");