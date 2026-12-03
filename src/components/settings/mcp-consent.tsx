"use client";
import { useState } from "react";
export function ConsentButton({ query }: { query: string }) {
  const [busy, setBusy] = useState(false),
    [error, setError] = useState("");
  return (
    <>
      <button
        disabled={busy}
        onClick={async () => {
          setBusy(true);
          setError("");
          try {
            const r = await fetch("/mcp/approve", {
              method: "POST",
              body: new URLSearchParams(query),
            });
            const b = await r.json();
            if (!r.ok) throw new Error(b.error?.message ?? "授权失败");
            window.location.assign(b.location);
          } catch (e) {
            setBusy(false);
            setError((e as Error).message);
          }
        }}
      >
        {busy ? "正在授权…" : "同意连接"}
      </button>
      <span role="status">{error}</span>
    </>
  );
}
