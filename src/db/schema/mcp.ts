import {
  index,
  integer,
  jsonb,
  pgTable,
  text,
  timestamp,
  unique,
  uuid,
} from "drizzle-orm/pg-core";
import { user } from "./auth";
import type { NoteImageInput } from "@/modules/notes/note-schema";

const time = (name: string) => timestamp(name, { withTimezone: true });
export const mcpConnections = pgTable(
  "mcp_connections",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    name: text("name").notNull(),
    scopes: text("scopes").array().notNull(),
    maxImages: integer("max_images").notNull(),
    dailyJobs: integer("daily_jobs").notNull(),
    redirectUri: text("redirect_uri"),
    tokenHash: text("token_hash").unique(),
    tokenUntil: time("token_until"),
    refreshHash: text("refresh_hash"),
    refreshUntil: time("refresh_until"),
    codeHash: text("code_hash"),
    challenge: text("challenge"),
    codeUntil: time("code_until"),
    createdAt: time("created_at").defaultNow().notNull(),
    lastUsedAt: time("last_used_at"),
  },
  (t) => [index("mcp_connection_owner").on(t.userId)],
);

export const mcpImages = pgTable(
  "mcp_images",
  {
    id: uuid("id").defaultRandom().primaryKey(),
    userId: text("user_id")
      .notNull()
      .references(() => user.id, { onDelete: "cascade" }),
    digest: text("digest").notNull(),
    image: jsonb("image").$type<NoteImageInput>().notNull(),
    palette: text("palette").array().notNull(),
  },
  (t) => [unique("mcp_image_owner_digest").on(t.userId, t.digest)],
);
