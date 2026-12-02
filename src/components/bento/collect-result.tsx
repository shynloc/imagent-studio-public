"use client";
import Link from "next/link";
import { useRef, useState } from "react";
import { bentoJson } from "./bento-client";

export function CollectBentoResult({ assetId }: { assetId: string }) {
  const lock = useRef(false);
  const [id, setId] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function collect() {
    if (lock.current) return;
    lock.current = true;
    setBusy(true);
    setError("");
    try {
      const result = await bentoJson<{ id: string }>("/api/v1/bento", {
        method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ assetId }),
      });
      setId(result.data.id);
    } catch (e) {
      setError(e instanceof Error ? e.message : "收录失败，可以重试。");
    } finally { lock.current = false; setBusy(false); }
  }
  return <div className="bento-collect-result" aria-live="polite">{id
    ? <Link href={"/bento/" + id}>已收录 · 打开灵感笔记 ↗</Link>
    : <button type="button" disabled={busy} onClick={collect}>{busy ? "正在收录…" : "收进灵感 Bento"}</button>}
    {error && <span role="alert">{error}</span>}</div>;
}
