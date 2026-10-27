import { computed, type ComputedRef } from 'vue';
import { usePageStore } from '@free-code/store';
import type { ComItemType } from '@free-code/types';
import type { MountTreeNode } from '../types';

export interface ApiMountTreeApi {
  pageElementTree: ComputedRef<MountTreeNode[]>;
  pageElementIds: ComputedRef<Set<string>>;
  /** 当前挂载组件 id（空串 = 页面加载）：树选择清空时可能写 undefined，统一按空串处理 */
  currentAutoLoadElementId: ComputedRef<string>;
  autoLoadElementTree: ComputedRef<MountTreeNode[]>;
  autoLoadElementMissing: ComputedRef<boolean>;
}

/** 页面组件树 → 「挂载组件」树选择；同时判断绑定是否已悬空 */
export function useApiMountTree(options: {
  autoLoad: () => boolean;
  autoLoadElementId: () => string;
}): ApiMountTreeApi {
  const pageStore = usePageStore();

  /** 页面组件树（含具名插槽）→ 挂载组件树：保留层级，方便按结构定位要挂载到哪个组件 */
  const pageElementTree = computed<MountTreeNode[]>(() => {
    const build = (elements: ComItemType[] | undefined): MountTreeNode[] =>
      (elements || []).map((element) => {
        const elementName = pageStore.elementsMap[element.id]?.name || element.name || element.type;
        const children = [...build(element.elements), ...(element.slots || []).flatMap((slot) => build(slot.elements))];
        return {
          value: element.id,
          label: `${elementName}（${element.type}）`,
          ...(children.length ? { children } : {}),
        };
      });
    return build(pageStore.elements);
  });

  /** 树里所有组件 id：判断挂载绑定是否悬空 */
  const pageElementIds = computed(() => {
    const ids = new Set<string>();
    const walk = (nodes: MountTreeNode[]) =>
      nodes.forEach((node) => {
        ids.add(node.value);
        walk(node.children || []);
      });
    walk(pageElementTree.value);
    return ids;
  });

  const currentAutoLoadElementId = computed(() => (options.autoLoadElementId() || '').trim());

  /** 「挂载组件」树：当前值已不在树里时补一个根节点，让悬空绑定可见、可清除 */
  const autoLoadElementTree = computed<MountTreeNode[]>(() => {
    const current = currentAutoLoadElementId.value;
    if (current && !pageElementIds.value.has(current)) {
      return [{ value: current, label: `已失效组件（${current}）` }, ...pageElementTree.value];
    }
    return pageElementTree.value;
  });

  /** 绑定的组件已被删除：运行时不会自动加载，基础信息里给出提示 */
  const autoLoadElementMissing = computed(
    () =>
      options.autoLoad() &&
      !!currentAutoLoadElementId.value &&
      !pageElementIds.value.has(currentAutoLoadElementId.value),
  );

  return {
    pageElementTree,
    pageElementIds,
    currentAutoLoadElementId,
    autoLoadElementTree,
    autoLoadElementMissing,
  };
}
