import { AppShell } from "@/components/app-shell/app-shell";
import { BentoGallery } from "@/components/bento/bento-gallery";
import { BentoNotebook } from "@/components/bento/bento-notebook";
import { z } from "zod";
import { bentoViews,type StudioView } from "@/components/bento/studio-tabs";
export default async function Page({searchParams}:{searchParams:Promise<{collection?:string;note?:string;view?:string;tag?:string;demo?:string}>}){
  const {collection,note,view,tag,demo}=await searchParams;
  if (z.uuid().safeParse(note).success && note) return <AppShell><BentoNotebook key={note} id={note} fromNote/></AppShell>;
  const selected=view&&Object.hasOwn(bentoViews,view)?view as StudioView:"gallery";
  return <AppShell><BentoGallery key={JSON.stringify([selected,collection,tag,demo])} view={selected} demo={selected==="map"&&demo==="1"} tag={typeof tag==="string"?tag.slice(0,100):""} collection={typeof collection==="string"?collection.slice(0,80):""}/></AppShell>;
}
