import { defineComponent, type PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { cx } from '@emotion/css';
import { ENV_SHORT_LABELS } from '@free-code/types';
import { envOverrideKeys } from '../../interceptor/ruleMeta';
import { isConditional, isEnabled, summarize } from '../model';
import { chipCss, condCss, disabledCss, envCss, noteCss, overlayChipCss, struckCss } from '../styles';

/** 一条规则 chip：摘要 + 条件 / 分环境 / 推演标注角标，完整信息走 tooltip */
export default defineComponent({
  name: 'InterceptorRuleChip',
  props: {
    rule: { type: Object as PropType<any>, required: true },
    /** 静态推演结论（被哪层覆盖 / 删除） */
    struck: { type: String, default: '' },
    /** 是否属于「本页追加」层 */
    overlay: { type: Boolean, default: false },
  },
  setup(props) {
    return () => {
      const { rule, struck, overlay } = props;
      const disabled = !isEnabled(rule);
      const conditional = isConditional(rule);
      const envKeys = envOverrideKeys(rule?.valueByEnv as Record<string, unknown> | undefined);
      // 分环境值是 raw JSON，这里只做展示摘要（与 chip 的默认值摘要同一截断口径）
      const envSummary = envKeys
        .map((env) => {
          const value = rule.valueByEnv[env];
          const text = typeof value === 'string' ? value : JSON.stringify(value);
          return `${env}=${text.length > 30 ? text.slice(0, 29) + '…' : text}`;
        })
        .join('；');
      const full = [
        summarize(rule),
        envKeys.length ? `（分环境值：${envSummary}）` : '',
        conditional ? '（含条件，运行期判定）' : '',
        disabled ? '（已停用）' : '',
        struck ? `【${struck}】` : '',
      ]
        .filter(Boolean)
        .join(' ');
      return (
        <>
          <ElTooltip content={full} placement="top">
            <span class={cx(chipCss, disabled && disabledCss, struck && struckCss, overlay && overlayChipCss)}>
              {summarize(rule)}
            </span>
          </ElTooltip>
          {conditional && (
            <span class={condCss} title={full}>
              条件
            </span>
          )}
          {envKeys.length > 0 && (
            <span class={envCss} title={full}>
              分环境 {envKeys.map((env) => ENV_SHORT_LABELS[env]).join('/')}
            </span>
          )}
          {struck && <span class={noteCss}>{struck}</span>}
        </>
      );
    };
  },
});
