import { z } from "zod";
import { families,type PaletteFacts } from "./palette-facts";
import {keysOf,summaryOf,termsOf,swatchesOf} from "./report-reading";

const list = z.array(z.string().trim().min(1).max(320)).max(8);
const keySet=z.array(z.string().trim().min(1).max(18)).min(3).max(4).refine(a=>new Set(a).size===a.length);
export const editorialSchema=z.object({
  summary:z.string().trim().refine(s=>{const n=Array.from(s.replace(/\s/g,"")).length;return n>=200&&n<=300;}),
  keywords:z.object({colors:keySet,aesthetics:keySet,visual:keySet,design:keySet,cautions:keySet}).strict(),
  terms:z.array(z.object({name:z.string().trim().min(1).max(24),meaning:z.string().trim().min(1).max(100)}).strict()).min(3).max(8),
}).strict();
export const authorSchema=z.object({
  name:z.string().trim().max(60), avatar:z.string().max(130000).regex(/^data:image\/jpeg;base64,\/9j\/[A-Za-z0-9+/]+=*$/).nullable(),
  links:z.array(z.object({label:z.string().trim().min(1).max(30),url:z.url({protocol:/^https$/}).max(500)
    .refine(s=>{try{const u=new URL(s);return !u.username&&!u.password;}catch{return false;}})}).strict()).max(5)
}).strict();
export type DossierAuthor=z.infer<typeof authorSchema>;
export const tasteSchema = z.object({
  colors:list, aesthetics:list, design:list, visual:list,
  brief:z.string().trim().min(1).max(3500), cautions:list,editorial:editorialSchema.optional(),
}).strict();
export type Taste = z.infer<typeof tasteSchema>;
export const dossierSchema=z.object({version:z.literal(1),completedAt:z.iso.datetime(),model:z.string().min(1).max(500),mode:z.enum(["visual","text"]),
  total:z.number().int().positive(),examined:z.number().int().positive(),pictures:z.number().int().nonnegative(),taste:tasteSchema,
  author:authorSchema.optional(),
  paletteFacts:z.object({works:z.number().int().nonnegative(),counts:z.partialRecord(z.enum(families),z.number().int().positive()),
    samples:z.partialRecord(z.enum(families),z.string().regex(/^#[a-f\d]{6}$/i)).optional()}).optional()}).strict()
  .refine(p=>p.pictures<=p.examined&&p.examined<=p.total&&(p.mode==="visual"||p.pictures===0)&&(!p.paletteFacts||
    (p.paletteFacts.works<=p.examined&&Object.values(p.paletteFacts.counts).every(n=>n<=p.paletteFacts!.works))));
export type Dossier = z.infer<typeof dossierSchema>;
export type TasteRun = { id:string; ids:string[]; offset:number; examined:number; pictures:number; mode:Dossier["mode"]; taste:Taste|null; model:string;target:string;paletteFacts?:PaletteFacts };
export type StudioState = { profile:Dossier|null; run:{id:string;total:number;offset:number;mode:Dossier["mode"]}|null; total:number };
export const dimensions = {colors:"颜色偏好",aesthetics:"美学偏好",design:"设计偏好",visual:"视觉偏好",cautions:"边界与不确定性"} as const;
export function exportDossier(profile:Dossier, format:"json"|"md") {
  if(format==="json") return JSON.stringify(profile,null,2);
  return ["# 我的美学档案", `分析范围：${profile.examined} / ${profile.total} 件；实际读图 ${profile.pictures} 张。生成时间：${profile.completedAt}`,
    ...(profile.author?[profile.author.name,...profile.author.links.map(l=>l.label+"："+l.url)]:[]),
    "## 审美总览\n"+summaryOf(profile),
    ...(profile.paletteFacts?["## 色卡事实\n"+profile.paletteFacts.works+" 件有色卡；每件每色系计一次："+swatchesOf(profile).map(s=>s.name+" "+s.count+" 件 · "+s.rgb+(s.sampled?"（取样）":"（示意）")).join("、")]:[]),
    ...Object.entries(dimensions).map(([k,label])=>"## "+label+"\n"+keysOf(profile,k as keyof typeof dimensions).join(" · ")+"\n"+(profile.taste[k as keyof typeof dimensions].map(s=>"- "+s).join("\n")||"证据不足")),
    "## 给创作 AI 的指令\n"+profile.taste.brief,"## 专业词笺\n"+termsOf(profile).map(t=>t.name+"："+t.meaning).join("\n")].join("\n\n");
}
