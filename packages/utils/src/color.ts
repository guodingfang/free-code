export const hexToRgb = (str: any): number[] | null => {
  let hexs: any = '';
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(str)) {
    console.warn(`Invalid hex color: ${str}`);
    return null;
  }
  str = str.replace('#', '');

  hexs = str.match(/../g);

  for (let i = 0; i < 3; i++) hexs[i] = parseInt(hexs[i], 16);
  return hexs;
};

export const rgbToHex = (r: any, g: any, b: any): string | null => {
  const reg = /^\d{1,3}$/;
  if (!reg.test(r) || !reg.test(g) || !reg.test(b)) {
    console.warn(`Invalid rgb color: ${r},${g},${b}`);
    return null;
  }
  const hexs = [r.toString(16), g.toString(16), b.toString(16)];

  for (let i = 0; i < 3; i++) if (hexs[i].length == 1) hexs[i] = `0${hexs[i]}`;
  return `#${hexs.join('')}`;
};

export function getDarkColor(color: string, level: number): string | null {
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(color)) {
    console.warn(`Invalid hex color: ${color}`);
    return null;
  }
  const rgb = hexToRgb(color);
  if (!rgb) return null;
  for (let i = 0; i < 3; i++) rgb[i] = Math.round(20.5 * level + rgb[i] * (1 - level));
  return rgbToHex(rgb[0], rgb[1], rgb[2]);
}

export const getLightColor = (color: string, level: number): string | null => {
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(color)) {
    console.warn(`Invalid hex color: ${color}`);
    return null;
  }
  const rgb = hexToRgb(color);
  if (!rgb) return null;

  for (let i = 0; i < 3; i++) rgb[i] = Math.round(255 * level + rgb[i] * (1 - level));

  return rgbToHex(rgb[0], rgb[1], rgb[2]);
};

/**
 * 将 base 颜色按 level 比例混入 mixer 颜色
 * level=0.9 → 结果 = 90% mixer + 10% base
 * 相比 getLightColor/getDarkColor 硬编码白/黑混合，此函数接受任意 mixer
 */
export const mixColor = (base: string, mixer: string, level: number): string | null => {
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(base) || !reg.test(mixer)) {
    console.warn(`Invalid hex color: base=${base}, mixer=${mixer}`);
    return null;
  }
  const baseRgb = hexToRgb(base);
  const mixerRgb = hexToRgb(mixer);
  if (!baseRgb || !mixerRgb) return null;

  const result = baseRgb.map((c, i) => Math.round(mixerRgb[i] * level + c * (1 - level)));
  return rgbToHex(result[0], result[1], result[2]);
};
