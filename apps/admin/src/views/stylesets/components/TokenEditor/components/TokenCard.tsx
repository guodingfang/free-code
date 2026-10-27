import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { RefreshLeft } from '@element-plus/icons-vue';
import { cn } from '@/utils/cn';
import type { StyleSetMode, StyleSetTokenKey } from '@free-code/types';
import { TOKEN_CATALOG } from '@free-code/ui';
import { getTokenDefaultHint, isTokenOverridden } from '../../../tokenDefaults';
import {
  cardClass,
  cardHeaderClass,
  cardLabelClass,
  cardModifiedClass,
  hintClass,
  keyClass,
  modifiedDotClass,
  resetButtonClass,
} from '../styles';
import TokenControl from './TokenControl';

/** 单个 Token 卡片：名称 / 覆盖标记 / 恢复按钮 / 取值控件 / 默认值提示 */
export default defineComponent({
  name: 'StyleSetTokenCard',
  props: {
    tokenKey: { type: String as PropType<StyleSetTokenKey>, required: true },
    model: { type: Object as PropType<Record<string, any>>, required: true },
    mode: { type: String as PropType<StyleSetMode>, required: true },
    onReset: { type: Function as PropType<(keys?: StyleSetTokenKey[]) => void>, required: true },
  },
  setup(props) {
    return () => {
      const tokenKey = props.tokenKey;
      const definition = TOKEN_CATALOG[tokenKey];
      const overridden = isTokenOverridden(tokenKey, props.mode, props.model[tokenKey]);
      return (
        <div class={cn(cardClass, overridden && cardModifiedClass)} data-modified={overridden ? 'true' : undefined}>
          <div class={cardHeaderClass}>
            <span class={cardLabelClass} title={definition.label}>
              {definition.label}
            </span>
            {overridden ? <span class={modifiedDotClass} /> : null}
            {overridden ? (
              <button
                type="button"
                class={resetButtonClass}
                title="恢复默认值"
                onClick={() => props.onReset([tokenKey])}
              >
                <RefreshLeft />
              </button>
            ) : null}
          </div>
          <TokenControl tokenKey={tokenKey} model={props.model} mode={props.mode} />
          <div class={hintClass} title={`${tokenKey} · ${getTokenDefaultHint(tokenKey, props.mode)}`}>
            <code class={keyClass}>{tokenKey}</code>
            <span> · {getTokenDefaultHint(tokenKey, props.mode)}</span>
          </div>
        </div>
      );
    };
  },
});
