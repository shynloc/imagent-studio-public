CREATE TABLE "bento_collections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	CONSTRAINT "bento_collection_owner_name" UNIQUE("user_id","name")
);
--> statement-breakpoint
CREATE TABLE "bento_dossiers" (
	"user_id" text PRIMARY KEY NOT NULL,
	"profile" jsonb,
	"run" jsonb,
	"lease" uuid,
	"lease_at" timestamp with time zone
);
--> statement-breakpoint
ALTER TABLE "bento_entries" ADD COLUMN "aesthetic_tags" jsonb DEFAULT '[]'::jsonb NOT NULL;--> statement-breakpoint
ALTER TABLE "bento_collections" ADD CONSTRAINT "bento_collections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bento_dossiers" ADD CONSTRAINT "bento_dossiers_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;