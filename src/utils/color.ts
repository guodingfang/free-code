import { MessageWarning } from '@/components';

export const hexToRgb = (str: any) => {
  let hexs: any = '';
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(str)) return MessageWarning('输入错误的hex');
  str = str.replace('#', '');

  hexs = str.match(/../g);

  for (let i = 0; i < 3; i++) hexs[i] = parseInt(hexs[i], 16);
  return hexs;
};

export const rgbToHex = (r: any, g: any, b: any) => {
  const reg = /^\d{1,3}$/;
  if (!reg.test(r) || !reg.test(g) || !reg.test(b)) return MessageWarning('输入错误的rgb颜色值');
  const hexs = [r.toString(16), g.toString(16), b.toString(16)];

  for (let i = 0; i < 3; i++) if (hexs[i].length == 1) hexs[i] = `0${hexs[i]}`;
  return `#${hexs.join('')}`;
};

export function getDarkColor(color: string, level: number) {
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(color)) return MessageWarning('输入错误的hex颜色值');
  const rgb = hexToRgb(color);
  for (let i = 0; i < 3; i++) rgb[i] = Math.round(20.5 * level + rgb[i] * (1 - level));
  return rgbToHex(rgb[0], rgb[1], rgb[2]);
}

export const getLightColor = (color: string, level: number) => {
  const reg = /^#?[0-9A-Fa-f]{6}$/;
  if (!reg.test(color)) return MessageWarning('输入错误的hex颜色值');
  const rgb = hexToRgb(color);

  for (let i = 0; i < 3; i++) rgb[i] = Math.round(255 * level + rgb[i] * (1 - level));

  return rgbToHex(rgb[0], rgb[1], rgb[2]);
};
