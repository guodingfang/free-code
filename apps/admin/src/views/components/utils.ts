/**
 * `childTypes` 后端是**扁平**的 string[]（允许拖入的子组件类型），不是按插槽分组的对象。
 * null / 空数组 = 不限制。
 */
export const childTypesSummary = (childTypes: string[] | null): string => {
  if (!childTypes || childTypes.length === 0) return '不限制';
  const shown = childTypes.slice(0, 3).join('、');
  return childTypes.length > 3 ? `${shown} 等 ${childTypes.length} 个` : shown;
};
