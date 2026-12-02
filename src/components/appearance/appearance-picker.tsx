"use client";

import { chooseTheme, useTheme } from "./theme-client";

const options = [
  ["paper", "纸间画廊", "浅色纸面、细边框和分组导航，新设备默认使用。"],
  ["classic", "经典手札", "原版配色、硬边阴影和熟悉的导航顺序。"],
] as const;

export function AppearancePicker() {
  const theme = useTheme();
  return <fieldset className="appearance-picker"><legend>界面主题</legend>
    <div className="appearance-options">{options.map(([id, name, description]) =>
      <label key={id} className="appearance-option" data-selected={theme === id}>
        <span className={`appearance-sample appearance-sample--${id}`} aria-hidden="true">
          <i /><i /><i /><i />
        </span>
        <span><input name="notebook-appearance" type="radio" value={id} checked={theme === id}
          onChange={() => chooseTheme(id)} /> <strong>{name}</strong></span>
        <small>{description}</small>
      </label>)}</div>
    <p>立即生效。偏好保存在当前浏览器，不会改变其他设备的主题。</p>
  </fieldset>;
}
