"use client";
import { useState } from "react";

// Locks belong to the current editing session, not to the stored original swatches.
export function mergeOriginalColors(current: string[], original: string[], locks: readonly number[]) {
  const lastLock = locks.reduce((last, i) => i < current.length ? Math.max(last, i) : last, -1);
  return Array.from({ length: Math.max(original.length, lastLock + 1) }, (_, i) =>
    locks.includes(i) ? current[i] : original[i] ?? current[i]);
}

export function PaletteEditor({ colors, original, onChange, disabled }: {
  colors: string[]; original: string[]; onChange: (colors: string[]) => void; disabled: boolean;
}) {
  const [locks, setLocks] = useState<number[]>([]);
  const last = colors.length - 1;
  return <fieldset className="bento-palette-editor" disabled={disabled}>
    <legend>我的创作配色</legend>
    <div className="bento-swatches">{colors.map((color, index) => <div key={index}>
      <label><input type="color" value={color} aria-label={`创作色 ${index + 1}`} disabled={locks.includes(index)}
        onChange={e => onChange(colors.map((old, i) => i === index ? e.target.value.toUpperCase() : old))} />{color}</label>
      <button type="button" aria-label={`锁定创作色 ${index + 1}`} aria-pressed={locks.includes(index)}
        onClick={() => setLocks(old => old.includes(index) ? old.filter(i => i !== index) : [...old, index])}>
        {locks.includes(index) ? "已锁定" : "锁定"}</button>
    </div>)}</div>
    <div className="bento-tools">
      <button type="button" disabled={!original.length} onClick={() => onChange(mergeOriginalColors(colors, original, locks))}>
        {locks.length ? "用原图配色更新未锁定色" : "复制原色到创作配色"}</button>
      <button type="button" disabled={colors.length >= 8} onClick={() => onChange([...colors, "#808080"])}>＋ 添加色</button>
      <button type="button" disabled={last < 0 || locks.includes(last)} onClick={() => onChange(colors.slice(0, last))}>移除末色</button>
    </div>
    <small>锁定只对本次编辑生效。保存的是创作配色，不会修改原图色卡。</small>
  </fieldset>;
}
