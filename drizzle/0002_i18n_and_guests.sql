ALTER TABLE "courses" ADD COLUMN "title_en" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "summary_en" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "description_md_en" text;--> statement-breakpoint
ALTER TABLE "courses" ADD COLUMN "starter_questions_en" text[];--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "title_en" text;--> statement-breakpoint
ALTER TABLE "lessons" ADD COLUMN "content_md_en" text;--> statement-breakpoint
ALTER TABLE "modules" ADD COLUMN "title_en" text;--> statement-breakpoint
ALTER TABLE "tracks" ADD COLUMN "tagline_en" text;--> statement-breakpoint
ALTER TABLE "tracks" ADD COLUMN "description_en" text;--> statement-breakpoint
ALTER TABLE "user" ADD COLUMN "is_guest" boolean DEFAULT false NOT NULL;--> statement-breakpoint
CREATE INDEX "user_guest_created_idx" ON "user" USING btree ("is_guest","created_at");