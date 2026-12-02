export type BentoSource = "note" | "upload" | "generation" | "detached";
export type BentoImage = {
  storageProvider: string; objectKey: string; displayUrl: string; thumbnailUrl: string;
  mimeType: string; width: number; height: number; sizeBytes: number; palette?: string[];
};

export type BentoCard = { id: string; source: BentoSource; title: string; cover: BentoImage | null; collection: string; createdAt: string };
/** A read-only map projection. The map never needs prompts, memories or original images. */
export type AtlasWork = { id: string; title: string; thumbnail: string | null; labels: string[]; palette: string[] };
export type BentoDetail = BentoCard & {
  noteId: string | null; images: BentoImage[]; provenance: Record<string, unknown>; tags: string[];
  style: string; interpretation: string; memory: string; creativePrompt: string; negativePrompt: string;
  originalPrompt: string; stylePrompt: string; customPalette: string[]; aestheticTags?:string[]; version: number;
};
