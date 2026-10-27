import { computed, ref, watch, type ComputedRef, type Ref, type WritableComputedRef } from 'vue';
import { evaluateCondition } from '@free-code/utils/expression';
import type { EditableRow, RuleField } from '../../ruleMeta';
import { WHEN_CUSTOM, WHEN_PRESETS } from '../constants';

export interface WhenConditionOptions {
  visible: () => boolean;
  draft: Ref<EditableRow>;
  set: (field: RuleField, value: string) => void;
}

export interface WhenConditionApi {
  whenCustom: Ref<boolean>;
  whenPreset: WritableComputedRef<string>;
  showCustomWhen: ComputedRef<boolean>;
  whenError: ComputedRef<string>;
}

/**
 * 生效条件（when）：预设下拉 + 自定义表达式。
 * 用独立标志追踪用户是否主动选了「自定义表达式」（选中后 getter 不再回弹到预设）。
 */
export function useWhenCondition(options: WhenConditionOptions): WhenConditionApi {
  const whenCustom = ref(false);

  // 每次弹窗打开时根据 when 值重算初始状态
  watch(
    options.visible,
    (visible) => {
      if (!visible) return;
      const whenExpr = options.draft.value.when;
      whenCustom.value = !!whenExpr && !WHEN_PRESETS.some((preset) => preset.value === whenExpr);
    },
    { immediate: true },
  );

  const whenPreset = computed({
    get: () => {
      if (whenCustom.value) return WHEN_CUSTOM;
      const whenExpr = options.draft.value.when;
      if (!whenExpr) return '';
      const hit = WHEN_PRESETS.find((preset) => preset.value === whenExpr);
      return hit ? hit.value : WHEN_CUSTOM;
    },
    set: (value: string) => {
      if (value === WHEN_CUSTOM) {
        whenCustom.value = true;
        return; // 切到自定义时不改 when，保留原值供编辑
      }
      whenCustom.value = false;
      options.set('when', value);
    },
  });

  const showCustomWhen = computed(() => whenCustom.value);

  /**
   * 条件合法性：非空且解析失败时预警。
   * 运行时对解析失败是「按恒真放行」（见 @free-code/store passWhen），
   * 所以写错条件不会报错、只会让规则对所有情况生效 —— 必须在编辑期暴露出来。
   * 用空 context 试算：标识符取到 undefined 不影响「能否解析」。
   */
  const whenError = computed(() => {
    const whenExpr = options.draft.value.when;
    if (!whenExpr.trim()) return '';
    try {
      evaluateCondition(whenExpr, {});
      return '';
    } catch (error: any) {
      return `表达式解析失败：${error?.message ?? error}。运行期将按「恒真」放行，规则会对所有情况生效。`;
    }
  });

  return { whenCustom, whenPreset, showCustomWhen, whenError };
}
