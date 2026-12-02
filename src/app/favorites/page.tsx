import { AppShell } from "@/components/app-shell/app-shell";
import { NoteGallery } from "@/components/notes/note-gallery";
import Link from "next/link";
import { redirect } from "next/navigation";

export default async function FavoritesPage({searchParams}:{searchParams:Promise<{manage?:string}>}) {
  if ((await searchParams).manage!=="1") redirect("/bento");
  return <AppShell><aside className="bento-invitation"><Link href="/bento">打开灵感 Bento ↗</Link><span>这里的收藏也会出现在你的灵感馆。</span></aside><NoteGallery view="favorites" heading="收藏" intro="把最常用、最值得反复调整的提示词集中在这里。" /></AppShell>;
}
