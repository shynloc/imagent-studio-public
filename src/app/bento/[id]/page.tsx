import { AppShell } from "@/components/app-shell/app-shell";
import { BentoNotebook } from "@/components/bento/bento-notebook";
export default async function Page({params}:{params:Promise<{id:string}>}){
  const {id}=await params;return <AppShell><BentoNotebook key={id} id={id}/></AppShell>;
}
