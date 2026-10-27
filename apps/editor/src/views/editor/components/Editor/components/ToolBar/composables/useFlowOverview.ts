import { ref } from 'vue';
import { useEditorStore, usePageStore, useDataStore } from '@free-code/store';
// 只取纯函数（写回算法），不要从包桶入口取：桶里带着 FlowEditorDialog → @vue-flow/* + monaco，
// 静态引用会把 20MB+ 的编辑器拽进首屏。
import { extractMappingEntries, diffMappingEntries, applyMappingOps } from '@free-code/flow/utils/mappingWriteback';

/** 整页数据流总览：打开时的快照、关闭与字段级映射写回 */
export function useFlowOverview() {
  const flowVisible = ref(false);
  const flowSource = ref<any>(null);

  /** 整页数据流总览：打开瞬间把 page/data store 深拷贝成快照，避免全景图随编辑实时抖动 */
  const openFlowOverview = () => {
    const pageStore = usePageStore();
    const dataStore = useDataStore();
    const clone = (value: any) => (value == null ? undefined : JSON.parse(JSON.stringify(value)));
    flowSource.value = {
      elements: clone(pageStore.elements),
      elementsMap: clone(pageStore.elementsMap),
      apis: clone(pageStore.apis),
      dicts: clone(pageStore.dicts),
      variables: clone(pageStore.variables),
      apiStates: clone(dataStore.states),
    };
    flowVisible.value = true;
  };

  const closeFlow = () => {
    flowVisible.value = false;
  };

  /**
   * 字段级数据映射保存：打开/重生成时的映射基线（payload.baseline）与当前编辑结果 diff，
   * 只把真实改动（改字段 / 解绑清空）写回 pageStore.elementsMap 的 config.props 槽位字面量，
   * 再翻转脏标记让顶栏保存可用。无改动则不落库、不脏化。
   */
  const handleDataMappingSave = (payload: { mode: string; nodes: any[]; edges: any[]; baseline: any[] }) => {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const current = extractMappingEntries(payload.edges || []);
    const mappingOperations = diffMappingEntries(payload.baseline || [], current);
    if (mappingOperations.length) {
      applyMappingOps(pageStore.elementsMap as Record<string, any>, mappingOperations);
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    }
    flowVisible.value = false;
  };

  return { flowVisible, flowSource, openFlowOverview, closeFlow, handleDataMappingSave };
}
