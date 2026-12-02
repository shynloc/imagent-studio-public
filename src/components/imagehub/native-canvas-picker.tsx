import type { NativeCanvas } from "@/modules/ai/native-image-models";

export function NativeCanvasPicker({ canvases, current, approximate, choose }: {
  canvases: NativeCanvas[]; current: NativeCanvas; approximate: boolean; choose: (value: NativeCanvas) => void;
}) {
  return <>
    <fieldset className="imagehub-options"><legend>画布比例</legend>
      <div className="imagehub-segments imagehub-segments--ratios">
        {canvases.filter(c => c.tier === current.tier).map(c =>
          <button type="button" key={c.ratio} aria-pressed={c.ratio === current.ratio} onClick={() => choose(c)}>{c.ratio}</button>)}
      </div>
    </fieldset>
    <fieldset className="imagehub-options"><legend>输出分辨率</legend>
      <div className="imagehub-segments imagehub-segments--resolutions">
        {canvases.filter(c => c.ratio === current.ratio).map(c =>
          <button type="button" key={c.tier} aria-pressed={c.tier === current.tier} onClick={() => choose(c)}>
            <strong>{c.tier === "512" ? "512px" : c.tier}</strong><small>{approximate ? c.ratio : `${c.width}×${c.height}`}</small>
          </button>)}
      </div>
      {approximate ? <p className="imagehub-option-note">Grok 按比例和分辨率档位出图，不指定精确像素；实际尺寸以生成的文件为准。</p> : null}
    </fieldset>
  </>;
}
