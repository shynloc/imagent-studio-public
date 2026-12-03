CREATE TABLE "mcp_connections" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"name" text NOT NULL,
	"scopes" text[] NOT NULL,
	"max_images" integer NOT NULL,
	"daily_jobs" integer NOT NULL,
	"redirect_uri" text,
	"token_hash" text,
	"token_until" timestamp with time zone,
	"refresh_hash" text,
	"refresh_until" timestamp with time zone,
	"code_hash" text,
	"challenge" text,
	"code_until" timestamp with time zone,
	"created_at" timestamp with time zone DEFAULT now() NOT NULL,
	"last_used_at" timestamp with time zone,
	CONSTRAINT "mcp_connections_token_hash_unique" UNIQUE("token_hash")
);
--> statement-breakpoint
CREATE TABLE "mcp_images" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"digest" text NOT NULL,
	"image" jsonb NOT NULL,
	"palette" text[] NOT NULL,
	CONSTRAINT "mcp_image_owner_digest" UNIQUE("user_id","digest")
);
--> statement-breakpoint
ALTER TABLE "mcp_connections" ADD CONSTRAINT "mcp_connections_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "mcp_images" ADD CONSTRAINT "mcp_images_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "mcp_connection_owner" ON "mcp_connections" USING btree ("user_id");