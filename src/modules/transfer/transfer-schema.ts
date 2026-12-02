import { z } from "zod";

import {
  createCharacterProfileSchema,
  noteCharacterAssociationSchema,
} from "@/modules/characters/character-schema";
import { createNoteSchema, imageInputSchema } from "@/modules/notes/note-schema";
import { TRANSFER_MAX_BYTES } from "./limits";
import { dossierSchema } from "@/modules/bento/taste";

const MAX_TRANSFER_ITEMS = 10_000;

const customTermSchema = z.object({
  category: z.string().min(1).max(100),
  label: z.string().min(1).max(200),
  value: z.string().min(1).max(2_000),
});

const portableNoteV1Schema = createNoteSchema
  .omit({ characterProfiles: true })
  .extend({ deletedAt: z.coerce.date().nullable().optional() });

const portableNoteV2Schema = portableNoteV1Schema.extend({
  id: z.uuid(),
  characterProfiles: z.array(noteCharacterAssociationSchema).max(8).default([]),
});

const portableCharacterProfileSchema = createCharacterProfileSchema.safeExtend({
  id: z.uuid(),
  archivedAt: z.coerce.date().nullable().optional(),
  deletedAt: z.coerce.date().nullable().optional(),
});

export const notebookExportV1Schema = z.object({
  format: z.literal("prompt-notebook-export"),
  version: z.literal(1),
  exportedAt: z.iso.datetime(),
  notes: z.array(portableNoteV1Schema).max(MAX_TRANSFER_ITEMS),
  customTerms: z.array(customTermSchema).max(MAX_TRANSFER_ITEMS),
});

export const notebookExportV2Schema = z.object({
  format: z.literal("prompt-notebook-export"),
  version: z.literal(2),
  exportedAt: z.iso.datetime(),
  characterProfiles: z.array(portableCharacterProfileSchema).max(MAX_TRANSFER_ITEMS),
  notes: z.array(portableNoteV2Schema).max(MAX_TRANSFER_ITEMS),
  customTerms: z.array(customTermSchema).max(MAX_TRANSFER_ITEMS),
});

const colors=z.array(z.string().regex(/^#[0-9a-f]{6}$/i)).max(8);
const mediaUrl=z.url({protocol:/^https?$/}).max(4000).refine(v=>{const url=new URL(v);return !url.username&&!url.password;});
const bentoImageSchema=imageInputSchema.extend({
  displayUrl:mediaUrl, thumbnailUrl:mediaUrl,palette:colors.optional(),
});
const portableBento=z.object({
  source:z.enum(["upload","note","detached","generation"]),sourceKey:z.string().min(1).max(1000),noteId:z.uuid().nullable(),
  title:z.string().max(200),collection:z.string().max(80),style:z.string().max(4000),interpretation:z.string().max(20000),
  memory:z.string().max(20000),creativePrompt:z.string().max(100000),stylePrompt:z.string().max(20000),negativePrompt:z.string().max(100000),
  images:z.array(bentoImageSchema).max(8),customPalette:colors,aestheticTags:z.array(z.string().max(60)).max(20).optional(),annotated:z.boolean(),createdAt:z.iso.datetime(),
  provenance:z.object({jobId:z.uuid().optional(),assetId:z.uuid().optional(),model:z.string().max(500).optional(),
    quality:z.string().max(40).optional(),width:z.number().int().optional(),height:z.number().int().optional(),
    prompt:z.string().max(100000).optional(),parameters:z.record(z.string().max(100),z.union([z.string().max(2000),z.number(),z.boolean()])).optional()}),
});
export const notebookExportV3Schema=notebookExportV2Schema.extend({
  version:z.literal(3), bento:z.array(portableBento).max(MAX_TRANSFER_ITEMS),
  bentoCollections:z.array(z.string().trim().min(1).max(80)).max(MAX_TRANSFER_ITEMS).optional(),bentoDossier:dossierSchema.optional(),
  files:z.array(z.object({key:z.string().max(1000),sha256:z.string().regex(/^[0-9a-f]{64}$/),
    bytes:z.string().min(4).max(TRANSFER_MAX_BYTES)})).max(MAX_TRANSFER_ITEMS),
});
export type NotebookExportV3=z.infer<typeof notebookExportV3Schema>;
export const notebookExportSchema = z
  .discriminatedUnion("version", [notebookExportV1Schema, notebookExportV2Schema,notebookExportV3Schema])
  .superRefine((document, context) => {
    const seenNoteIds = new Set<string>();
    for (const [index, note] of document.notes.entries()) {
      if (!note.id) continue;
      if (seenNoteIds.has(note.id)) {
        context.addIssue({
          code: "custom",
          path: ["notes", index, "id"],
          message: "Note IDs must be unique within an export",
        });
      }
      seenNoteIds.add(note.id);
    }
    if(document.version===3){
      const unique=new Set<string>(),starred=new Set(document.notes.filter(n=>n.favorite).map(n=>n.id));
      for(const [i,e] of document.bento.entries()){
        const k=e.source+":"+e.sourceKey;
        if(unique.has(k) || (e.source==="note" ? !e.noteId||e.noteId!==e.sourceKey||!starred.has(e.noteId)||e.images.length>0 : e.noteId!==null))
          context.addIssue({code:"custom",path:["bento",i],message:"Invalid or duplicate Bento relationship"});
        unique.add(k);
      }
      const refs=new Set([...document.bento,...document.notes,...document.characterProfiles].flatMap(x=>x.images.filter(i=>i.storageProvider==="local").map(i=>i.objectKey)));
      if(refs.size!==document.files.length || document.files.some(f=>!refs.delete(f.key)))
        context.addIssue({code:"custom",path:["files"],message:"Missing, duplicate or unreferenced local file"});
    }
    if (document.version === 1) return;
    const profileIds = new Set(document.characterProfiles.map((profile) => profile.id));
    const seenProfileIds = new Set<string>();
    for (const [index, profile] of document.characterProfiles.entries()) {
      if (seenProfileIds.has(profile.id)) {
        context.addIssue({
          code: "custom",
          path: ["characterProfiles", index, "id"],
          message: "Character profile IDs must be unique within an export",
        });
      }
      seenProfileIds.add(profile.id);
    }
    for (const [noteIndex, note] of document.notes.entries()) {
      for (const [associationIndex, association] of note.characterProfiles.entries()) {
        if (!profileIds.has(association.id)) {
          context.addIssue({
            code: "custom",
            path: ["notes", noteIndex, "characterProfiles", associationIndex, "id"],
            message: "A note references a character profile that is not included in the export",
          });
        }
      }
    }
  });

export type NotebookExportV1 = z.infer<typeof notebookExportV1Schema>;
export type NotebookExportV2 = z.infer<typeof notebookExportV2Schema>;
export type NotebookExport = z.infer<typeof notebookExportSchema>;
