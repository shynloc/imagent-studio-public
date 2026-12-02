CREATE TABLE "bento_entries" (
	"id" uuid PRIMARY KEY DEFAULT gen_random_uuid() NOT NULL,
	"user_id" text NOT NULL,
	"source" text NOT NULL,
	"source_key" text NOT NULL,
	"note_id" uuid,
	"title" text DEFAULT '' NOT NULL,
	"images" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"provenance" jsonb DEFAULT '{}'::jsonb NOT NULL,
	"collection" text DEFAULT '' NOT NULL,
	"style" text DEFAULT '' NOT NULL,
	"interpretation" text DEFAULT '' NOT NULL,
	"memory" text DEFAULT '' NOT NULL,
	"creative_prompt" text DEFAULT '' NOT NULL,
	"negative_prompt" text DEFAULT '' NOT NULL,
	"custom_palette" jsonb DEFAULT '[]'::jsonb NOT NULL,
	"version" integer DEFAULT 1 NOT NULL,
	"created_at" timestamp (3) with time zone DEFAULT now() NOT NULL,
	CONSTRAINT "bento_owner_source_key" UNIQUE("user_id","source","source_key"),
	CONSTRAINT "bento_note_kind" CHECK (("bento_entries"."source" = 'note' AND "bento_entries"."note_id" IS NOT NULL) OR ("bento_entries"."source" IN ('upload','generation','detached') AND "bento_entries"."note_id" IS NULL))
);
--> statement-breakpoint
ALTER TABLE "bento_entries" ADD CONSTRAINT "bento_entries_user_id_user_id_fk" FOREIGN KEY ("user_id") REFERENCES "public"."user"("id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
ALTER TABLE "bento_entries" ADD CONSTRAINT "bento_note_owner_fk" FOREIGN KEY ("note_id","user_id") REFERENCES "public"."prompt_notes"("id","user_id") ON DELETE cascade ON UPDATE no action;--> statement-breakpoint
CREATE INDEX "bento_owner_page_idx" ON "bento_entries" USING btree ("user_id","created_at" DESC NULLS LAST,"id" DESC NULLS LAST);
--> statement-breakpoint
-- Old clients, bulk operations, restores and imports all write prompt_notes.
-- Keep one transactional bridge instead of relying on every caller to dual-write.
CREATE FUNCTION bento_sync_favorite() RETURNS trigger LANGUAGE plpgsql AS $$
BEGIN
  IF TG_OP <> 'DELETE' THEN
    IF NEW.favorite THEN
      INSERT INTO bento_entries(user_id,source,source_key,note_id)
        VALUES(NEW.user_id,'note',NEW.id::text,NEW.id)
        ON CONFLICT(user_id,source,source_key) DO NOTHING;
      RETURN NEW;
    END IF;
    IF TG_OP = 'INSERT' THEN RETURN NEW; END IF;
  END IF;
  -- Preserve an annotated entry as an independent inspiration when a previous
  -- client unstars the note or the trash is emptied. A pristine bookmark may go.
  UPDATE bento_entries SET source='detached',source_key=id::text,note_id=NULL,
    title=COALESCE(NULLIF(title,''),OLD.title),
    creative_prompt=COALESCE(NULLIF(creative_prompt,''),OLD.prompt),
    negative_prompt=COALESCE(NULLIF(negative_prompt,''),OLD.negative_prompt,''),
    images=COALESCE((SELECT jsonb_agg(jsonb_build_object(
      'storageProvider',i.storage_provider,'objectKey',i.object_key,'displayUrl',i.display_url,
      'thumbnailUrl',i.thumbnail_url,'mimeType',i.mime_type,'width',i.width,'height',i.height,'sizeBytes',i.size_bytes)
      ORDER BY i.is_cover DESC,i.sort_order) FROM prompt_images i WHERE i.note_id=OLD.id AND i.user_id=OLD.user_id),'[]'::jsonb),
    version=version+1 WHERE user_id=OLD.user_id AND note_id=OLD.id AND version>1;
  DELETE FROM bento_entries WHERE user_id=OLD.user_id AND note_id=OLD.id;
  IF TG_OP='DELETE' THEN RETURN OLD; END IF;
  RETURN NEW;
END $$;
--> statement-breakpoint
CREATE TRIGGER bento_favorite_write AFTER INSERT OR UPDATE OF favorite ON prompt_notes
FOR EACH ROW EXECUTE FUNCTION bento_sync_favorite();
--> statement-breakpoint
CREATE TRIGGER bento_favorite_purge BEFORE DELETE ON prompt_notes
FOR EACH ROW EXECUTE FUNCTION bento_sync_favorite();
--> statement-breakpoint
INSERT INTO bento_entries(user_id,source,source_key,note_id,collection,created_at)
SELECT user_id,'note',id::text,id,'原收藏',updated_at FROM prompt_notes WHERE favorite
ON CONFLICT(user_id,source,source_key) DO NOTHING;
