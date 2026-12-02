"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import type { BentoCard } from "@/modules/bento/types";
import { bentoJson } from "./bento-client";

export function RelatedEntries({ collection, id }: { collection: string; id: string }) {
  const [items, setItems] = useState<BentoCard[]>([]);
  useEffect(() => {
    const request = new AbortController();
    bentoJson<BentoCard[]>("/api/v1/bento?" + new URLSearchParams({ collection }), { signal: request.signal })
      .then(({ data }) => { if (!request.signal.aborted) setItems(data.filter(item => item.id !== id).slice(0, 4)); })
      .catch(() => { /* The collection link below remains available. */ });
    return () => request.abort();
  }, [collection, id]);
  return <nav className="bento-related" aria-label="相关灵感">
    <h3>继续探索</h3><Link href={"/bento?" + new URLSearchParams({ collection })}>同一灵感集 · {collection} ↗</Link>
    {items.length > 0 && <ul>{items.map(item => <li key={item.id}><Link href={"/bento/" + item.id}>{item.title}</Link></li>)}</ul>}
  </nav>;
}
