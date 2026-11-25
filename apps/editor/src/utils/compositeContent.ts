import { createDefaultPageConfig } from '@free-code/types';
import type { ComponentAssetContent, ComponentEntryType, PageSchema } from '@free-code/types';

/**
 * 组合组件 content ⇄ 编辑器画布的双向换算。
 * 画布用页面结构（elements + elementsMap），资产只存这一份结构，页面级资产一律不参与。
 */

/** content → `setPageData` 可吃的页面骨架：空 content 等价于一张空画布 */
export function contentToPageData(component: { name: string; content?: ComponentAssetContent | null }): PageSchema {
  return {
    pageId: '',
    pageName: component.name,
    moduleId: null,
    config: createDefaultPageConfig(),
    events: [],
    apis: {},
    variables: [],
    dicts: [],
    overlays: [],
    elements: component.content?.elements || [],
    elementsMap: component.content?.elementsMap || {},
  };
}

/** 页面快照 → 资产 content：根节点没有父节点，parentId 不能写进资产 */
export function snapshotToContent(snapshot: {
  elements?: ComponentAssetContent['elements'] | null;
  elementsMap?: Record<string, ComponentEntryType> | null;
}): ComponentAssetContent {
  const elements = (snapshot.elements || []).map((root) => {
    const next = { ...root };
    delete next.parentId;
    return next;
  });
  return { elements, elementsMap: snapshot.elementsMap || {} };
}
