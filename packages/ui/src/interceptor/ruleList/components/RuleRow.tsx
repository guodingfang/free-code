import { defineComponent, type PropType } from 'vue';
import { ElButton, ElIcon, ElPopconfirm, ElSwitch, ElTooltip } from 'element-plus';
import { ArrowDown, ArrowUp, Delete, EditPen } from '@element-plus/icons-vue';
import { cx } from '@emotion/css';
import { ENV_SHORT_LABELS } from '@free-code/types';
import { OP_META, envOverrideKeys, rowSummary, type EditableRow, type Phase } from '../../ruleMeta';
import type { RuleGroupsApi } from '../composables/useRuleGroups';
import {
  actionsCss,
  chipAfterCss,
  chipBeforeCss,
  chipCss,
  condCss,
  disabledCss,
  envCss,
  opBtnCss,
  rowCss,
  summaryCss,
} from '../styles';

/** 单条规则行：启停、摘要（可点开查看/编辑）、条件与分环境徽标、操作按钮 */
export default defineComponent({
  name: 'InterceptorRuleRow',
  props: {
    phase: { type: String as PropType<Phase>, required: true },
    index: { type: Number, required: true },
    /** 本阶段行数（用于「下移」按钮的边界判断） */
    count: { type: Number, required: true },
    row: { type: Object as PropType<EditableRow>, required: true },
    readonly: { type: Boolean, default: false },
    groups: { type: Object as PropType<RuleGroupsApi>, required: true },
  },
  setup(props) {
    return () => {
      const { phase, index, count, row, readonly, groups } = props;
      const meta = OP_META[row.op];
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
            disabled={readonly}
            onChange={(value: string | number | boolean) => groups.setEnabled(phase, index, Boolean(value))}
          />
          <span class={cx(chipCss, phase === 'before' ? chipBeforeCss : chipAfterCss)}>{meta?.label ?? row.op}</span>
          <ElTooltip content={tooltip} placement="top">
            <button
              type="button"
              class={cx(summaryCss, isDisabled && disabledCss)}
              title={rowSummary(row)}
              onClick={() => groups.openForm(phase, index)}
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
            <ElTooltip content={readonly ? '查看规则' : '编辑规则'} placement="top">
              <ElButton text size="small" class={opBtnCss} onClick={() => groups.openForm(phase, index)}>
                <ElIcon size={13}>
                  <EditPen />
                </ElIcon>
              </ElButton>
            </ElTooltip>
            {readonly ? null : (
              <>
                <ElTooltip content="上移" placement="top">
                  <ElButton
                    text
                    size="small"
                    class={opBtnCss}
                    disabled={index === 0}
                    onClick={() => groups.move(phase, index, -1)}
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
                    disabled={index === count - 1}
                    onClick={() => groups.move(phase, index, 1)}
                  >
                    <ElIcon size={13}>
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                </ElTooltip>
                <ElPopconfirm title="删除该规则？" width="160px" onConfirm={() => groups.removeRow(phase, index)}>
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
  },
});
