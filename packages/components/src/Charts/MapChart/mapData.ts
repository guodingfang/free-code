/** 陕西省地市分区；只需要省轮廓时可换成同目录的 610000.json。 */
export const DEFAULT_MAP_URL = 'https://geo.datav.aliyun.com/areas_v3/bound/610000_full.json';

/**
 * 同一 URL 必须在 ECharts 里注册成稳定的名字，否则多个地图实例互相覆盖；
 * 用 URL 的哈希拼名字，避免把长地址直接写进 option。
 */
export function mapNameForUrl(url: string): string {
  const text = String(url || '');
  let hash = 0x811c9dc5;
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193);
  }
  return `free-code-map-${(hash >>> 0).toString(36)}`;
}
