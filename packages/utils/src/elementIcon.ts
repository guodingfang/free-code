/** Element Plus 图标以虚拟地址写进物料 URL 字段：不需要上传，由渲染端按名称懒加载图标组件 */
export const ELEMENT_ICON_PREFIX = 'el-icon:';

export function elementIconName(value: unknown): string {
  const text = typeof value === 'string' ? value.trim() : '';
  return text.startsWith(ELEMENT_ICON_PREFIX) ? text.slice(ELEMENT_ICON_PREFIX.length) : '';
}

export function isElementIconValue(value: unknown): boolean {
  return elementIconName(value) !== '';
}

export function elementIconValue(name: string): string {
  return `${ELEMENT_ICON_PREFIX}${String(name || '').trim()}`;
}
