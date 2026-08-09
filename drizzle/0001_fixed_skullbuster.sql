CREATE TYPE "public"."condition_code" AS ENUM('NM', 'LP', 'MP', 'HP', 'DMG');--> statement-breakpoint
CREATE TYPE "public"."copy_status" AS ENUM('owned', 'previously_owned', 'wanted');--> statement-breakpoint
CREATE TYPE "public"."leave_reason_code" AS ENUM('sold', 'lost', 'other');--> statement-breakpoint
CREATE TABLE "card_copies" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" uuid NOT NULL,
	"tcgdex_card_id" text NOT NULL,
	"status" "copy_status" NOT NULL,
	"condition_code" "condition_code",
	"custom_image_url" text,
	"leave_reason_code" "leave_reason_code",
	"leave_note" text,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"updated_at" timestamp with time zone DEFAULT now() NOT NULL
);
--> statement-breakpoint
ALTER TABLE "card_copies" ADD CONSTRAINT "card_copies_user_id_users_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."users"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "card_copies_user_id_idx" ON "card_copies" USING btree ("user_id");--> statement-breakpoint
CREATE INDEX "card_copies_user_status_idx" ON "card_copies" USING btree ("user_id","status");--> statement-breakpoint
CREATE UNIQUE INDEX "card_copies_wanted_uniq" ON "card_copies" USING btree ("user_id","tcgdex_card_id") WHERE "card_copies"."status" = 'wanted';--> statement-breakpoint
CREATE UNIQUE INDEX "card_copies_previous_uniq" ON "card_copies" USING btree ("user_id","tcgdex_card_id") WHERE "card_copies"."status" = 'previously_owned';