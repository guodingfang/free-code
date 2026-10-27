import { ref, type ComputedRef, type Ref } from 'vue';
import type { ApiRef, ApiTransform } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';
import { ruleSummary } from '../utils';

export interface ApiTransformsApi {
  ruleDialog: Ref<boolean>;
  editingRule: Ref<ApiTransform | null>;
  openAddRule: () => void;
  openEditRule: (rule: ApiTransform) => void;
  onRuleSaved: (rule: ApiTransform) => void;
  removeRule: (rule: ApiTransform) => Promise<void>;
  reorderRule: (from: number, to: number) => void;
  getRuleSummary: (rule: ApiTransform) => string;
}

export interface ApiTransformsOptions {
  ensureApi: () => ApiRef | null;
  selectedTransforms: ComputedRef<ApiTransform[] | undefined>;
  commit: () => void;
}

/** 转换规则（仅 API 模式）：弹窗开关、增删改与排序，均原地修改元素 config 上的规则数组 */
export function useTransforms(options: ApiTransformsOptions): ApiTransformsApi {
  const ruleDialog = ref(false);
  const editingRule = ref<ApiTransform | null>(null);

  const openAddRule = () => {
    editingRule.value = null;
    ruleDialog.value = true;
  };
  const openEditRule = (rule: ApiTransform) => {
    editingRule.value = rule;
    ruleDialog.value = true;
  };

  const onRuleSaved = (rule: ApiTransform) => {
    const api = options.ensureApi();
    if (!api) return;
    const list = api.transforms || (api.transforms = []);
    if (editingRule.value) {
      const index = list.indexOf(editingRule.value);
      if (index >= 0) list[index] = rule;
    } else {
      list.push(rule);
    }
    options.commit();
  };

  const removeRule = async (rule: ApiTransform) => {
    const ok = await confirmDelete('确定删除该转换规则吗？删除后不可恢复。');
    if (!ok) return;
    const list = options.selectedTransforms.value;
    if (!list) return;
    const index = list.indexOf(rule);
    if (index >= 0) list.splice(index, 1);
    options.commit();
  };

  const reorderRule = (from: number, to: number) => {
    const list = options.selectedTransforms.value;
    if (!list || list.length < 2) return;
    const [moved] = list.splice(from, 1);
    list.splice(to, 0, moved);
    options.commit();
  };

  return {
    ruleDialog,
    editingRule,
    openAddRule,
    openEditRule,
    onRuleSaved,
    removeRule,
    reorderRule,
    getRuleSummary: ruleSummary,
  };
}
