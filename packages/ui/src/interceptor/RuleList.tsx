import { defineComponent, type PropType } from 'vue';
import type { RequestInterceptors } from '@free-code/types';
import RuleFormDialog from './RuleFormDialog';
import type { ContextCandidate } from './contextCandidates';
import { useRuleGroups } from './ruleList/composables/useRuleGroups';
import RuleSection from './ruleList/components/RuleSection';
import { captionCss, captionHintCss, captionRowCss, countCss, readonlyTagCss, rootCss } from './ruleList/styles';

/**
 * InterceptorRuleList —— 某一层拦截器的规则列表（可编辑 / 只读）。
 *
 * 从 ConfigDialog 抽出的内嵌视图：直接以 `modelValue` 为数据源，任何改动
 * （启停、排序、删除、单条规则提交）立即经 `normalizeInterceptors` 序列化后
 * emit `update:modelValue`，宿主无需再套一层「确定」。
 *
 * - 列表行始终是已通过校验的规则（新增/编辑走 RuleFormDialog，提交前校验），
 *   因此即时序列化不会丢草稿。
 * - `only` 控制只显示 / 只保留哪一阶段；`readonly` 只留「查看」入口。
 */
export default defineComponent({
  name: 'InterceptorRuleList',
  props: {
    modelValue: { type: Object as PropType<RequestInterceptors | null>, default: null },
    only: { type: String as PropType<'before' | 'after' | 'all'>, default: 'all' },
    readonly: { type: Boolean, default: false },
    /** 列表上方的标题（宿主不传则只渲染两个阶段卡片） */
    caption: { type: String, default: '' },
    /** 标题行右侧的说明文字 */
    hint: { type: String, default: '' },
    /** 页面级表达式候选（vars / apis），透传给规则表单的「插入变量」 */
    contextCandidates: { type: Array as PropType<ContextCandidate[]>, default: () => [] },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const groups = useRuleGroups(
      { modelValue: () => props.modelValue, only: () => props.only },
      () => props.readonly,
      emit,
    );

    return () => (
      <>
        <div class={rootCss}>
          {props.caption ? (
            <div class={captionRowCss}>
              <span class={captionCss}>{props.caption}</span>
              <span class={countCss}>{groups.total.value} 条</span>
              {props.readonly ? <span class={readonlyTagCss}>只读</span> : null}
              {props.hint ? <span class={captionHintCss}>{props.hint}</span> : null}
            </div>
          ) : null}
          {groups.showPhase('before') ? (
            <RuleSection phase="before" rows={groups.beforeRows.value} readonly={props.readonly} groups={groups} />
          ) : null}
          {groups.showPhase('after') ? (
            <RuleSection phase="after" rows={groups.afterRows.value} readonly={props.readonly} groups={groups} />
          ) : null}
        </div>
        <RuleFormDialog
          modelValue={groups.formVisible.value}
          phase={groups.formPhase.value}
          row={groups.formRow.value}
          title={groups.formTitle.value}
          readonly={props.readonly}
          contextCandidates={props.contextCandidates}
          onUpdate:modelValue={(visible: boolean) => (groups.formVisible.value = visible)}
          onSubmit={groups.onFormSubmit}
          onDelete={groups.deleteFormRow}
        />
      </>
    );
  },
});
