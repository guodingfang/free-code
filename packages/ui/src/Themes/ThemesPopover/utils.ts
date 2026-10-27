/** 统一成小写 #rrggbb：预置色比较、原生取色器回填都只认这个格式 */
export function normalizeHex(value?: string): string {
  const text = (value || '').trim().toLowerCase();
  const shortHex = /^#([0-9a-f])([0-9a-f])([0-9a-f])$/.exec(text);
  if (shortHex) {
    return `#${shortHex[1]}${shortHex[1]}${shortHex[2]}${shortHex[2]}${shortHex[3]}${shortHex[3]}`;
  }
  return /^#[0-9a-f]{6}$/.test(text) ? text : '';
}
