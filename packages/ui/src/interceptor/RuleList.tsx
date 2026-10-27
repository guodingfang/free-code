import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import { ElButton, ElIcon, ElPopconfirm, ElSwitch, ElTooltip } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, EditPen, Plus } from '@element-plus/icons-vue';
import { css, cx } from '@emotion/css';
import type { RequestInterceptors } from '@free-code/types';
import { ENV_SHORT_LABELS } from '@free-code/types';
import RuleFormDialog from './RuleFormDialog';
import {
  OP_META,
  envOverrideKeys,
  normalizeInterceptors,
  rowFromRule,
  rowSummary,
  type EditableRow,
  type Phase,
} from './ruleMeta';
import type { ContextCandidate } from './contextCandidates';

const rootCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

const captionRowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  flexWrap: 'wrap',
  minHeight: '20px',
});
const captionCss = css({ fontSize: '13px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
const countCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '8px',
  padding: '0 7px',
  color: 'var(--el-text-color-regular)',
  background: 'var(--el-fill-color)',
});
const readonlyTagCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  color: 'var(--el-text-color-secondary)',
  background: 'var(--el-fill-color)',
});
const captionHintCss = css({
  marginLeft: 'auto',
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  lineHeight: 1.5,
});

const sectionCss = css({
  border: '1px solid var(--el-border-color-lighter)',
  borderRadius: '10px',
  overflow: 'hidden',
  background: 'var(--el-bg-color)',
});
const sectionHeadCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  minHeight: '38px',
  padding: '0 14px',
  background: 'var(--background-color-subtle)',
  borderBottom: '1px solid var(--border-color-light)',
});
const dotCss = css({ width: '6px', height: '6px', borderRadius: '50%', flexShrink: 0 });
const sectionTitleCss = css({ fontSize: '13px', fontWeight: 600, color: 'var(--el-text-color-primary)' });
const headHintCss = css({
  marginLeft: 'auto',
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.5,
});

const rowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '7px 14px',
  minHeight: '42px',
  transition: 'background-color .15s',
  '& + &': { borderTop: '1px solid var(--el-border-color-lighter)' },
  '&:hover': { background: 'var(--background-color-hover)' },
  '&:hover .fc-rule-actions': { opacity: 1 },
});
const chipCss = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  whiteSpace: 'nowrap',
});
const chipBeforeCss = css({
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
});
const chipAfterCss = css({
  color: 'var(--success-color)',
  background: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
});
const summaryCss = css({
  flex: '1 1 auto',
  minWidth: 0,
  padding: 0,
  border: 'none',
  background: 'transparent',
  textAlign: 'left',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  cursor: 'pointer',
  transition: 'color .15s',
  '&:hover': { color: 'var(--primary-color)' },
  '&:focus-visible': { outline: '2px solid var(--border-color-focus)', outlineOffset: '2px', borderRadius: '3px' },
});
const disabledCss = css({ opacity: 0.55, fontStyle: 'italic' });
const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--warning-color)',
  background: 'color-mix(in srgb, var(--warning-color) 16%, transparent)',
  cursor: 'help',
});
/** 分环境取值徽标（哪些环境单独覆盖了值） */
const envCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: 'var(--info-color)',
  background: 'color-mix(in srgb, var(--info-color) 16%, transparent)',
  cursor: 'help',
});
const actionsCss = css({
  display: 'flex',
  alignItems: 'center',
  flexShrink: 0,
  opacity: 0.65,
  transition: 'opacity .15s',
});
const opBtnCss = css({ padding: '0 3px', margin: '0' });
const emptyCss = css({
  padding: '18px 14px',
  fontSize: '12px',
  color: 'var(--el-text-color-placeholder)',
  textAlign: 'center',
});
const addRowCss = css({ padding: '6px 10px 8px', borderTop: '1px solid var(--border-color-light)' });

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
    const beforeRows = ref<EditableRow[]>([]);
    const afterRows = ref<EditableRow[]>([]);

    const syncFromValue = (value: RequestInterceptors | null) => {
      beforeRows.value = (value?.before || []).map((rule) => rowFromRule('before', rule));
      afterRows.value = (value?.after || []).map((rule) => rowFromRule('after', rule));
    };
    watch(() => props.modelValue, syncFromValue, { immediate: true });

    const rowsOf = (phase: Phase): EditableRow[] => (phase === 'before' ? beforeRows.value : afterRows.value);
    const showPhase = (phase: Phase) => props.only === 'all' || props.only === phase;
    const commit = () =>
      emit('update:modelValue', normalizeInterceptors(beforeRows.value, afterRows.value, props.only));

    const total = computed(
      () => (showPhase('before') ? beforeRows.value.length : 0) + (showPhase('after') ? afterRows.value.length : 0),
    );

    const setEnabled = (phase: Phase, index: number, value: boolean) => {
      rowsOf(phase)[index].enabled = value;
      commit();
    };
    const move = (phase: Phase, index: number, direction: -1 | 1) => {
      const rows = rowsOf(phase);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= rows.length) return;
      const [row] = rows.splice(index, 1);
      rows.splice(targetIndex, 0, row);
      commit();
    };
    const removeRow = (phase: Phase, index: number) => {
      rowsOf(phase).splice(index, 1);
      commit();
    };

    // —— 单条规则表单弹窗（新增 index=-1；编辑 index=i；readonly 时同样可点开查看）——
    const formVisible = ref(false);
    const formPhase = ref<Phase>('before');
    const formIndex = ref(-1);
    const formTitle = computed(() => (props.readonly ? '查看规则' : formIndex.value < 0 ? '新增规则' : '编辑规则'));
    const formRow = computed<EditableRow | null>(() =>
      formIndex.value < 0 ? null : (rowsOf(formPhase.value)[formIndex.value] ?? null),
    );
    const openForm = (phase: Phase, index: number) => {
      formPhase.value = phase;
      formIndex.value = index;
      formVisible.value = true;
    };
    const onFormSubmit = (row: EditableRow) => {
      const rows = rowsOf(formPhase.value);
      if (formIndex.value < 0) rows.push(row);
      else rows[formIndex.value] = row;
      commit();
    };

    const renderRow = (phase: Phase, index: number) => {
      const row = rowsOf(phase)[index];
      const meta = OP_META[row.op];
      const isReadonly = props.readonly;
      const rows = rowsOf(phase);
      const isDisabled = !row.enabled;
      const envKeys = envOverrideKeys(row.valueByEnv);
      const envSummary = envKeys.map((env) => `${env}=${row.valueByEnv[env]}`).join('；');
      const tooltip = [
        rowSummary(row),
        envKeys.length ? `（分环境值：${envSummary}）` : '',
        row.when.trim() ? '（含生效条件，运行期判定）' : '',
        isDisabled ? '（已停用）' : '',
      ]
        .filter(Boolean)
        .join(' ');
      return (
        <div class={rowCss}>
          <ElSwitch
            size="small"
            modelValue={row.enabled}
            disabled={isReadonly}
            onChange={(value: string | number | boolean) => setEnabled(phase, index, Boolean(value))}
          />
          <span class={cx(chipCss, phase === 'before' ? chipBeforeCss : chipAfterCss)}>{meta?.label ?? row.op}</span>
          <ElTooltip content={tooltip} placement="top">
            <button
              type="button"
              class={cx(summaryCss, isDisabled && disabledCss)}
              title={rowSummary(row)}
              onClick={() => openForm(phase, index)}
            >
              {rowSummary(row)}
            </button>
          </ElTooltip>
          {row.when.trim() ? (
            <span class={condCss} title={`生效条件：${row.when}`}>
              条件
            </span>
          ) : null}
          {envKeys.length ? (
            <span class={envCss} title={`分环境值：${envSummary}`}>
              分环境 {envKeys.map((env) => ENV_SHORT_LABELS[env]).join('/')}
            </span>
          ) : null}
          <div class={cx(actionsCss, 'fc-rule-actions')}>
            <ElTooltip content={isReadonly ? '查看规则' : '编辑规则'} placement="top">
              <ElButton text size="small" class={opBtnCss} onClick={() => openForm(phase, index)}>
                <ElIcon size={13}>
                  <EditPen />
                </ElIcon>
              </ElButton>
            </ElTooltip>
            {isReadonly ? null : (
              <>
                <ElTooltip content="上移" placement="top">
                  <ElButton
                    text
                    size="small"
                    class={opBtnCss}
                    disabled={index === 0}
                    onClick={() => move(phase, index, -1)}
                  >
                    <ElIcon size={13}>
                      <ArrowUp />
                    </ElIcon>
                  </ElButton>
                </ElTooltip>
                <ElTooltip content="下移" placement="top">
                  <ElButton
                    text
                    size="small"
                    class={opBtnCss}
                    disabled={index === rows.length - 1}
                    onClick={() => move(phase, index, 1)}
                  >
                    <ElIcon size={13}>
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                </ElTooltip>
                <ElPopconfirm title="删除该规则？" width="160px" onConfirm={() => removeRow(phase, index)}>
                  <ElTooltip content="删除规则" placement="top">
                    <ElButton text size="small" type="danger" class={opBtnCss}>
                      <ElIcon size={13}>
                        <Delete />
                      </ElIcon>
                    </ElButton>
                  </ElTooltip>
                </ElPopconfirm>
              </>
            )}
          </div>
        </div>
      );
    };

    const section = (phase: Phase) => {
      if (!showPhase(phase)) return null;
      const rows = rowsOf(phase);
      const isBefore = phase === 'before';
      return (
        <div class={sectionCss}>
          <div class={sectionHeadCss}>
            <span class={dotCss} style={{ background: isBefore ? 'var(--warning-color)' : 'var(--success-color)' }} />
            <span class={sectionTitleCss}>{isBefore ? '前置拦截' : '后置拦截'}</span>
            <span class={countCss}>{rows.length} 条</span>
            <span class={headHintCss}>{isBefore ? '请求发出前执行，可短路' : '响应 data 写回前加工'}</span>
          </div>
          {rows.length === 0 ? (
            <div class={emptyCss}>尚未配置{isBefore ? '前置' : '后置'}规则</div>
          ) : (
            rows.map((_, index) => renderRow(phase, index))
          )}
          {props.readonly ? null : (
            <div class={addRowCss}>
              <ElButton text type="primary" size="small" icon={Plus} onClick={() => openForm(phase, -1)}>
                新增{isBefore ? '前置' : '后置'}规则
              </ElButton>
            </div>
          )}
        </div>
      );
    };

    return () => (
      <>
        <div class={rootCss}>
          {props.caption ? (
            <div class={captionRowCss}>
              <span class={captionCss}>{props.caption}</span>
              <span class={countCss}>{total.value} 条</span>
              {props.readonly ? <span class={readonlyTagCss}>只读</span> : null}
              {props.hint ? <span class={captionHintCss}>{props.hint}</span> : null}
            </div>
          ) : null}
          {section('before')}
          {section('after')}
        </div>
        <RuleFormDialog
          modelValue={formVisible.value}
          phase={formPhase.value}
          row={formRow.value}
          title={formTitle.value}
          readonly={props.readonly}
          contextCandidates={props.contextCandidates}
          onUpdate:modelValue={(visible: boolean) => (formVisible.value = visible)}
          onSubmit={onFormSubmit}
          onDelete={() => {
            if (formIndex.value >= 0) removeRow(formPhase.value, formIndex.value);
          }}
        />
      </>
    );
  },
});
