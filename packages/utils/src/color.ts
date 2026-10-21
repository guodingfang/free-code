export const hexToRgb = (text: any): number[] | null => {
  let hexs: any = '';
  const pattern = /^#?[0-9A-Fa-f]{6}$/;
  if (!pattern.test(text)) {
    console.warn(`Invalid hex color: ${text}`);
    return null;
  }
  text = text.replace('#', '');

  hexs = text.match(/../g);

  for (let index = 0; index < 3; index++) hexs[index] = parseInt(hexs[index], 16);
  return hexs;
};

export const rgbToHex = (red: any, green: any, blue: any): string | null => {
  const pattern = /^\d{1,3}$/;
  if (!pattern.test(red) || !pattern.test(green) || !pattern.test(blue)) {
    console.warn(`Invalid rgb color: ${red},${green},${blue}`);
    return null;
  }
  const hexs = [red.toString(16), green.toString(16), blue.toString(16)];

  for (let index = 0; index < 3; index++) if (hexs[index].length == 1) hexs[index] = `0${hexs[index]}`;
  return `#${hexs.join('')}`;
};

export function getDarkColor(color: string, level: number): string | null {
  const pattern = /^#?[0-9A-Fa-f]{6}$/;
  if (!pattern.test(color)) {
    console.warn(`Invalid hex color: ${color}`);
    return null;
  }
  const rgb = hexToRgb(color);
  if (!rgb) return null;
  for (let index = 0; index < 3; index++) rgb[index] = Math.round(20.5 * level + rgb[index] * (1 - level));
  return rgbToHex(rgb[0], rgb[1], rgb[2]);
}

export const getLightColor = (color: string, level: number): string | null => {
  const pattern = /^#?[0-9A-Fa-f]{6}$/;
  if (!pattern.test(color)) {
    console.warn(`Invalid hex color: ${color}`);
    return null;
  }
  const rgb = hexToRgb(color);
  if (!rgb) return null;

  for (let index = 0; index < 3; index++) rgb[index] = Math.round(255 * level + rgb[index] * (1 - level));

  return rgbToHex(rgb[0], rgb[1], rgb[2]);
};

/**
 * 解析常见 CSS 颜色为 RGB（不含 alpha）。
 * 支持 `#rgb`、`#rrggbb`、`rgb()`、`rgba()`；解析失败返回 null。
 */
const parseColorToRgb = (color: string): number[] | null => {
  if (typeof color !== 'string') return null;
  const value = color.trim();

  const hexMatch = value.match(/^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/);
  if (hexMatch) {
    let hex = hexMatch[1];
    if (hex.length === 3) hex = hex.split('').map((char) => char + char).join('');
    return [parseInt(hex.slice(0, 2), 16), parseInt(hex.slice(2, 4), 16), parseInt(hex.slice(4, 6), 16)];
  }

  const rgbMatch = value.match(/^rgba?\(\s*([\d.]+)\s*[, ]\s*([\d.]+)\s*[, ]\s*([\d.]+)/i);
  if (rgbMatch) {
    return [Number(rgbMatch[1]), Number(rgbMatch[2]), Number(rgbMatch[3])].map((component) =>
      Math.max(0, Math.min(255, component)),
    );
  }

  return null;
};

/**
 * 将 base 颜色按 level 比例混入 mixer 颜色
 * level=0.9 → 结果 = 90% mixer + 10% base
 * 相比 getLightColor/getDarkColor 硬编码白/黑混合，此函数接受任意 mixer。
 *
 * 解析失败时不返回 null，而是退化为 CSS `color-mix()` 表达式：
 * 这样样式集里的 `var(--x)` / `hsl()` 等值也能生成可用的色阶（旧浏览器可能不支持）。
 */
export const mixColor = (base: string, mixer: string, level: number): string => {
  const baseRgb = parseColorToRgb(base);
  const mixerRgb = parseColorToRgb(mixer);
  if (!baseRgb || !mixerRgb) {
    const mixerPercent = Math.round(level * 100);
    return `color-mix(in srgb, ${mixer} ${mixerPercent}%, ${base})`;
  }

  const result = baseRgb.map((component, index) => Math.round(mixerRgb[index] * level + component * (1 - level)));
  return rgbToHex(result[0], result[1], result[2]) as string;
};
