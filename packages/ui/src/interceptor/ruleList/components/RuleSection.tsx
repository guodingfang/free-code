import { defineComponent, type PropType } from 'vue';
import { Plus } from '@element-plus/icons-vue';
import { Button } from '../../../General/Button';
import type { EditableRow, Phase } from '../../ruleMeta';
import type { RuleGroupsApi } from '../composables/useRuleGroups';
import RuleRow from './RuleRow';
import {
  addRowCss,
  countCss,
  dotCss,
  emptyCss,
  headHintCss,
  sectionCss,
  sectionHeadCss,
  sectionTitleCss,
} from '../styles';

/** 一个阶段（前置 / 后置）的规则列表卡片 */
export default defineComponent({
  name: 'InterceptorRuleSection',
  props: {
    phase: { type: String as PropType<Phase>, required: true },
    rows: { type: Array as PropType<EditableRow[]>, required: true },
    readonly: { type: Boolean, default: false },
    groups: { type: Object as PropType<RuleGroupsApi>, required: true },
  },
  setup(props) {
    return () => {
      const { phase, rows, readonly, groups } = props;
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
            rows.map((row, index) => (
              <RuleRow
                key={index}
                phase={phase}
                index={index}
                count={rows.length}
                row={row}
                readonly={readonly}
                groups={groups}
              />
            ))
          )}
          {readonly ? null : (
            <div class={addRowCss}>
              <Button text type="primary" size="small" icon={Plus} onClick={() => groups.openForm(phase, -1)}>
                新增{isBefore ? '前置' : '后置'}规则
              </Button>
            </div>
          )}
        </div>
      );
    };
  },
});
