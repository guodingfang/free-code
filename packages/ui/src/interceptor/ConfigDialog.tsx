import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import { ElButton, ElIcon, ElPopconfirm, ElSwitch, ElTooltip } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, EditPen, Plus } from '@element-plus/icons-vue';
import { css, cx } from '@emotion/css';
import type { RequestInterceptors } from '@free-code/types';
import { Dialog } from '../Dialog';
import RuleFormDialog from './RuleFormDialog';
import { OP_META, normalizeInterceptors, rowFromRule, rowSummary, type EditableRow, type Phase } from './ruleMeta';
import type { ContextCandidate } from './contextCandidates';

const phaseHeadCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  margin: '2px 0 4px',
});
const headTitleCss = css({ fontWeight: 600, fontSize: '13px', color: 'var(--el-text-color-primary)' });
const headCountCss = css({
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '8px',
  padding: '0 7px',
  color: 'var(--el-text-color-regular)',
  background: 'var(--el-fill-color)',
});
const ghostCss = css({ color: 'var(--el-text-color-placeholder)' });
const emptyCss = css({ fontSize: '12px', color: 'var(--el-text-color-placeholder)', padding: '2px 0 4px' });

const rowCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '4px 2px',
  '& + &': { borderTop: '1px solid var(--el-border-color-lighter)' },
});
const chipCss = css({
  flexShrink: 0,
  fontSize: '11px',
  lineHeight: '18px',
  borderRadius: '3px',
  padding: '0 6px',
  color: '#1f6feb',
  background: 'rgba(64,158,255,.12)',
  whiteSpace: 'nowrap',
});
const sumCss = css({
  flex: '1 1 auto',
  minWidth: '0',
  fontFamily: "'JetBrains Mono', Consolas, Menlo, monospace",
  fontSize: '12px',
  color: 'var(--el-text-color-regular)',
  whiteSpace: 'nowrap',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  cursor: 'pointer',
});
const condCss = css({
  flexShrink: 0,
  fontSize: '10px',
  lineHeight: '16px',
  borderRadius: '3px',
  padding: '0 4px',
  color: '#b25e09',
  background: 'rgba(230,162,60,.16)',
  cursor: 'help',
});
const disabledCss = css({ opacity: 0.55, fontStyle: 'italic' });
const opBtnCss = css({ padding: '0 3px', margin: '0' });
const opGroupCss = css({ display: 'flex', alignItems: 'center', flexShrink: 0 });
const addCss = css({
  color: 'var(--el-color-primary)',
  cursor: 'pointer',
  userSelect: 'none',
  fontSize: '13px',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '2px',
  padding: '2px 0',
});
const footerHintCss = css({
  fontSize: '12px',
  color: 'var(--el-text-color-secondary)',
  lineHeight: 1.6,
});

/**
 * InterceptorConfigDialog —— 某「一层」请求拦截器编辑弹窗（模块 / 页面 / 接口 共用）。
 *
 * value 为 RequestInterceptors；打开时以 rowFromRule 灌进本地草稿，body 内展示
 * 「前置 / 后置」两个紧凑规则列表（only 裁剪）。「确定」经 normalizeInterceptors
 * 序列化后 emit save，「取消」/ 遮罩关闭直接丢弃草稿（提交边界留在宿主）。
 *
 * readonly：列表完整只读展示；编辑图标仍可点开 RuleFormDialog 查看单条完整字段。
 */
export default defineComponent({
  name: 'InterceptorConfigDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    value: { type: Object as PropType<RequestInterceptors | null>, default: null },
    only: { type: String as PropType<'before' | 'after' | 'all'>, default: 'all' },
    readonly: { type: Boolean, default: false },
    title: { type: String, default: '拦截器配置' },
    /** 页面级表达式候选（vars / apis），透传给规则表单的「可用变量」面板 */
    contextCandidates: { type: Array as PropType<ContextCandidate[]>, default: () => [] },
  },
  emits: ['update:modelValue', 'save'],
  setup(props, { emit }) {
    const beforeRows = ref<EditableRow[]>([]);
    const afterRows = ref<EditableRow[]>([]);

    watch(
      () => props.modelValue,
      (visible) => {
        if (!visible) return;
        beforeRows.value = (props.value?.before || []).map((rule: any) => rowFromRule('before', rule));
        afterRows.value = (props.value?.after || []).map((rule: any) => rowFromRule('after', rule));
      },
      { immediate: true },
    );

    const rowsOf = (phase: Phase): EditableRow[] => (phase === 'before' ? beforeRows.value : afterRows.value);
    const setEnabled = (phase: Phase, index: number, value: boolean) => {
      rowsOf(phase)[index].enabled = value;
    };
    const move = (phase: Phase, index: number, direction: -1 | 1) => {
      const rows = rowsOf(phase);
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= rows.length) return;
      const [row] = rows.splice(index, 1);
      rows.splice(targetIndex, 0, row);
    };
    const removeRow = (phase: Phase, index: number) => rowsOf(phase).splice(index, 1);

    // —— 单条规则表单弹窗（新增 index=-1；编辑 index=i；readonly 时同样可点开查看）——
    const formVisible = ref(false);
    const formPhase = ref<Phase>('before');
    const formIndex = ref(-1);
    const formTitle = computed(() => (props.readonly ? '查看规则' : formIndex.value < 0 ? '新增规则' : '编辑规则'));
    const formRow = computed<EditableRow | null>(() => {
      if (formIndex.value < 0) return null;
      return rowsOf(formPhase.value)[formIndex.value] ?? null;
    });
    const openForm = (phase: Phase, index: number) => {
      formPhase.value = phase;
      formIndex.value = index;
      formVisible.value = true;
    };
    const onFormSubmit = (row: EditableRow) => {
      const rows = rowsOf(formPhase.value);
      if (formIndex.value < 0) rows.push(row);
      else rows[formIndex.value] = row;
    };

    const close = () => emit('update:modelValue', false);
    const save = () => {
      emit('save', normalizeInterceptors(beforeRows.value, afterRows.value, props.only));
      close();
    };

    const renderRow = (phase: Phase, index: number) => {
      const row = rowsOf(phase)[index];
      const meta = OP_META[row.op];
      const isReadonly = props.readonly;
      const rows = rowsOf(phase);
      const isDisabled = !row.enabled;
      const tooltip = [
        rowSummary(row),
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
          <span class={chipCss}>{meta?.label ?? row.op}</span>
          <ElTooltip content={tooltip} placement="top">
            <span class={cx(sumCss, isDisabled && disabledCss)} onClick={() => openForm(phase, index)}>
              {rowSummary(row)}
            </span>
          </ElTooltip>
          {row.when.trim() ? (
            <span class={condCss} title={`生效条件：${row.when}`}>
              条件
            </span>
          ) : null}
          <div class={opGroupCss}>
            <ElButton text size="small" class={opBtnCss} onClick={() => openForm(phase, index)}>
              <ElIcon size={13}>
                <EditPen />
              </ElIcon>
            </ElButton>
            {isReadonly ? null : (
              <>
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
                <ElPopconfirm title="删除该规则？" width="160px" onConfirm={() => removeRow(phase, index)}>
                  <ElButton text size="small" type="danger" class={opBtnCss}>
                    <ElIcon size={13}>
                      <Delete />
                    </ElIcon>
                  </ElButton>
                </ElPopconfirm>
              </>
            )}
          </div>
        </div>
      );
    };

    const section = (phase: Phase) => {
      if (props.only !== 'all' && props.only !== phase) return null;
      const rows = rowsOf(phase);
      return (
        <div>
          <div class={phaseHeadCss}>
            <span class={headTitleCss}>
              {phase === 'before' ? '前置拦截（请求发出前，可短路）' : '后置拦截（对结果 data 加工）'}
            </span>
            <span class={headCountCss}>{rows.length} 条</span>
            <span class={ghostCss} style={{ fontSize: '11px' }}>
              启用/停用、点击规则或铅笔可查看编辑
            </span>
          </div>
          {rows.length === 0 ? (
            <div class={emptyCss}>未配置{phase === 'before' ? '前置' : '后置'}拦截规则</div>
          ) : (
            rows.map((_, index) => <div key={index}>{renderRow(phase, index)}</div>)
          )}
          {props.readonly ? null : (
            <div class={addCss} onClick={() => openForm(phase, -1)}>
              <ElIcon size={13}>
                <Plus />
              </ElIcon>{' '}
              新增{phase === 'before' ? '前置' : '后置'}规则
            </div>
          )}
        </div>
      );
    };

    return () => [
      <Dialog
        modelValue={props.modelValue}
        title={props.title}
        width="760px"
        appendToBody
        onUpdate:modelValue={(visible: boolean) => emit('update:modelValue', visible)}
      >
        {{
          default: () => (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '14px' }}>
              {section('before')}
              {section('after')}
            </div>
          ),
          footer: () => (
            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
              <div class={footerHintCss}>
                值的「表达式」类型与「生效条件」支持 <code>{'{{ }}'}</code> 安全表达式（ctx：apis / vars / env /
                sessionStorage / localStorage；后置另含 data / raw；计算列行内含 row / index）。
              </div>
              <div style={{ textAlign: 'right' }}>
                <ElButton onClick={close}>{props.readonly ? '关闭' : '取消'}</ElButton>
                {props.readonly ? null : (
                  <ElButton type="primary" onClick={save}>
                    确定
                  </ElButton>
                )}
              </div>
            </div>
          ),
        }}
      </Dialog>,
      <RuleFormDialog
        modelValue={formVisible.value}
        phase={formPhase.value}
        row={formRow.value}
        title={formTitle.value}
        readonly={props.readonly}
        contextCandidates={props.contextCandidates}
        onUpdate:modelValue={(visible: boolean) => (formVisible.value = visible)}
        onSubmit={onFormSubmit}
      />,
    ];
  },
});
