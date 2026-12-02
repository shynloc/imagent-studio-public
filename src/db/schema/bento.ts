import { sql } from "drizzle-orm";
import { check, foreignKey, index, integer, jsonb, pgTable, text, timestamp, unique, uuid } from "drizzle-orm/pg-core";
import { user } from "./auth";
import { promptNotes } from "./notes";
import type { BentoImage, BentoSource } from "@/modules/bento/types";
import type { Dossier, TasteRun } from "@/modules/bento/taste";

export const bentoEntries = pgTable("bento_entries", {
  id: uuid("id").defaultRandom().primaryKey(),
  userId: text("user_id").notNull().references(() => user.id, { onDelete: "cascade" }),
  source: text("source").$type<BentoSource>().notNull(),
  sourceKey: text("source_key").notNull(),
  noteId: uuid("note_id"),
  title: text("title").notNull().default(""),
  images: jsonb("images").$type<BentoImage[]>().notNull().default([]),
  provenance: jsonb("provenance").$type<Record<string, unknown>>().notNull().default({}),
  collection: text("collection").notNull().default(""),
  aestheticTags: jsonb("aesthetic_tags").$type<string[]>().notNull().default([]),
  style: text("style").notNull().default(""),
  interpretation: text("interpretation").notNull().default(""),
  memory: text("memory").notNull().default(""),
  creativePrompt: text("creative_prompt").notNull().default(""),
  stylePrompt: text("style_prompt").notNull().default(""),
  negativePrompt: text("negative_prompt").notNull().default(""),
  customPalette: jsonb("custom_palette").$type<string[]>().notNull().default([]),
  version: integer("version").default(1).notNull(),
  createdAt: timestamp("created_at", { withTimezone: true, precision: 3 }).defaultNow().notNull(),
}, t => [
  unique("bento_owner_source_key").on(t.userId, t.source, t.sourceKey),
  foreignKey({ columns: [t.noteId, t.userId], foreignColumns: [promptNotes.id, promptNotes.userId], name: "bento_note_owner_fk" }).onDelete("cascade"),
  index("bento_owner_page_idx").on(t.userId, t.createdAt.desc(), t.id.desc()),
  check("bento_note_kind", sql`(${t.source} = 'note' AND ${t.noteId} IS NOT NULL) OR (${t.source} IN ('upload','generation','detached') AND ${t.noteId} IS NULL)`),
]);

export const bentoCollections=pgTable("bento_collections",{
  id:uuid("id").defaultRandom().primaryKey(),
  userId:text("user_id").notNull().references(()=>user.id,{onDelete:"cascade"}),
  name:text("name").notNull(),
},t=>[unique("bento_collection_owner_name").on(t.userId,t.name)]);

export const bentoDossiers=pgTable("bento_dossiers",{
  userId:text("user_id").primaryKey().references(()=>user.id,{onDelete:"cascade"}),
  profile:jsonb("profile").$type<Dossier>(), run:jsonb("run").$type<TasteRun>(),
  lease:uuid("lease"), leaseAt:timestamp("lease_at",{withTimezone:true}),
});
