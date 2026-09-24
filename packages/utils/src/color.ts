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
 * 将 base 颜色按 level 比例混入 mixer 颜色
 * level=0.9 → 结果 = 90% mixer + 10% base
 * 相比 getLightColor/getDarkColor 硬编码白/黑混合，此函数接受任意 mixer
 */
export const mixColor = (base: string, mixer: string, level: number): string | null => {
  const pattern = /^#?[0-9A-Fa-f]{6}$/;
  if (!pattern.test(base) || !pattern.test(mixer)) {
    console.warn(`Invalid hex color: base=${base}, mixer=${mixer}`);
    return null;
  }
  const baseRgb = hexToRgb(base);
  const mixerRgb = hexToRgb(mixer);
  if (!baseRgb || !mixerRgb) return null;

  const result = baseRgb.map((component, index) => Math.round(mixerRgb[index] * level + component * (1 - level)));
  return rgbToHex(result[0], result[1], result[2]);
};
