import { computed, shallowRef } from 'vue';
import { ElMessage } from 'element-plus';
import type { ComponentAssetContent, ComponentVO } from '@free-code/types';
import { usePageStore } from '@free-code/store';
import { getComponentDetailApi, updateComponentApi } from '@/api';
import { contentToPageData, snapshotToContent } from '@/utils/compositeContent';
import { markPageClean } from './pageDirty';
import { usePublishedComponents } from './usePublishedComponents';
import { countElements } from '@/layout/components/Header/countElements';

/**
 * 组合组件内容编辑模式：把资产 content 当成一份临时页面载入画布，
 * 保存写回组件资产（content）而不是页面工作副本。
 */
const editingComposite = shallowRef<ComponentVO | null>(null);

export const currentComposite = computed(() => editingComposite.value);

export const isCompositeEditing = () => Boolean(editingComposite.value);

export const compositeElementCount = computed(() => countElements(usePageStore().elements));

/** 画布真值 → 资产 content：只留结构，根节点 parentId 不属于资产 */
export function buildCompositeContent(): ComponentAssetContent {
  const pageStore = usePageStore();
  pageStore.syncActiveLayer();
  return snapshotToContent(JSON.parse(JSON.stringify(pageStore.buildPageSnapshot())));
}

export function enterCompositeEditing(component: ComponentVO) {
  editingComposite.value = component;
  // 没有 content 时是空画布：新建的组合组件可以直接从零搭结构
  usePageStore().setPageData(contentToPageData(component));
  markPageClean();
}

/** 关闭模式只清状态，画布内容由调用方的下一次 bootstrap 覆盖 */
export function leaveCompositeEditing() {
  editingComposite.value = null;
}

export async function bootstrapCompositeEditor(compositeId: string): Promise<ComponentVO | null> {
  const component = await getComponentDetailApi(compositeId);
  if (!component || component.type !== 'composite') {
    ElMessage.error('组合组件不存在或类型不匹配');
    return null;
  }
  enterCompositeEditing(component);
  return component;
}

/** 写回 /components/update：整份更新，元数据必须原样带上，否则 icon / 状态 / 子组件限制被清空 */
export async function saveCompositeContent(): Promise<boolean> {
  const component = editingComposite.value;
  if (!component) return false;
  const updated = await updateComponentApi({
    id: component.id,
    code: component.code,
    name: component.name,
    type: 'composite',
    groupName: component.groupName || undefined,
    icon: component.icon || undefined,
    description: component.description || undefined,
    status: component.status,
    sort: component.sort ?? undefined,
    version: component.version || undefined,
    childTypes: component.childTypes || undefined,
    content: buildCompositeContent(),
  });
  if (!updated) return false;
  editingComposite.value = updated;
  // 左栏组件面板缓存着旧 content，不失效的话重新拖入还是旧结构
  usePublishedComponents('composite').invalidate();
  markPageClean();
  return true;
}
