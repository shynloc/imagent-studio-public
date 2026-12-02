"use client";

import { useState, type ChangeEvent } from "react";
import { TRANSFER_MAX_BYTES } from "@/modules/transfer/limits";

interface Preview {
  notes: number;
  bento:number;
  newNotes: number;
  existingNotes: number;
  characterProfiles: number;
  newCharacterProfiles: number;
  existingCharacterProfiles: number;
  characterAssociations: number;
  customTerms: number;
  fingerprint: string;
}

export function DataTransfer() {
  const [document, setDocument] = useState("");
  const [preview, setPreview] = useState<Preview | null>(null);
  const [message, setMessage] = useState("");
  const [pending, setPending] = useState(false);

  async function choose(event: ChangeEvent<HTMLInputElement>) {
    setPreview(null); setMessage("");
    const file = event.target.files?.[0];
    if (!file) return;
    if (file.size > TRANSFER_MAX_BYTES) { setMessage("导入文件不能超过 44 MiB。"); return; }
    setPending(true);
    try {
      const text = await file.text();
      setDocument(text);
      const response = await fetch("/api/v1/account/import/preview", { method: "POST", headers: { "content-type": "application/json" }, body: text });
      const result = await response.json();
      if (response.ok) setPreview(result.data); else setMessage(result.error?.message ?? "无法读取导入文件。");
    }catch{setMessage("备份文件或网络暂不可用，请重新选择文件。");}
    finally{setPending(false);}
  }

  async function commit() {
    if (!preview || !window.confirm(`将导入 ${preview.newNotes} 条新笔记、${preview.newCharacterProfiles} 个新 AI Model，并核对 ${preview.bento} 条灵感。继续吗？`)) return;
    setPending(true); setMessage("");
    try {
      const response = await fetch("/api/v1/account/import/commit", { method: "POST", headers: { "content-type": "application/json" }, body: document });
      const result = await response.json();
      if (response.ok) { setMessage(`导入完成：新增 ${result.data.imported} 条笔记、${result.data.importedCharacterProfiles ?? 0} 个 AI Model；恢复 ${result.data.restoredBento??0} 条灵感。`); setPreview(null); }
      else setMessage(result.error?.message ?? "导入失败，请稍后重试。");
    }catch{setMessage("连接中断，未确认导入结果。可用同一份备份重试。");}
    finally{setPending(false);}
  }

  return <section className="device-manager data-transfer" aria-labelledby="data-transfer-title">
    <div><span className="section-kicker">PORTABILITY</span><h3 id="data-transfer-title">备份与迁移</h3><p>备份包括提示词、AI 模特、灵感 Bento 及其私人记忆。本地图片随文件迁移；图床图片保留原链接。请妥善保存 JSON。单个文件上限 44 MiB，超出请备份数据库与媒体卷。</p></div>
    <div className="data-transfer__actions"><a className="primary-action" href="/api/v1/account/export">导出全部数据</a><label className="file-action">选择 JSON 备份<input accept="application/json,.json" disabled={pending} onChange={choose} type="file" /></label></div>
    {pending ? <p role="status">正在处理…</p> : null}
    {preview?<p>备份中的灵感 Bento：{preview.bento} 条</p>:null}
    {preview ? <div className="import-preview" role="status"><strong>导入预览</strong><span>新笔记 {preview.newNotes} 条 · 已存在 {preview.existingNotes} 条 · 新 AI Model {preview.newCharacterProfiles} 个 · 已存在 {preview.existingCharacterProfiles} 个 · 角色关联 {preview.characterAssociations} 条 · 自定义词汇 {preview.customTerms} 条</span><small>校验码 {preview.fingerprint}</small><button className="primary-action" disabled={pending} type="button" onClick={commit}>确认导入</button></div> : null}
    {message ? <p className="form-message" role="status">{message}</p> : null}
  </section>;
}
