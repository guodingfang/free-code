import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElColorPicker, ElInput, ElOption, ElSelect } from 'element-plus';
import type { StyleSetMode, StyleSetTokenKey } from '@free-code/types';
import { TOKEN_CATALOG } from '@free-code/ui';
import { getModeInitialValue } from '../../../tokenDefaults';
import { colorRowClass, swatchClass } from '../styles';

/** 单个 Token 的取值控件：颜色 / 枚举 / 文本 */
export default defineComponent({
  name: 'StyleSetTokenControl',
  props: {
    tokenKey: { type: String as PropType<StyleSetTokenKey>, required: true },
    model: { type: Object as PropType<Record<string, any>>, required: true },
    mode: { type: String as PropType<StyleSetMode>, required: true },
  },
  setup(props) {
    const placeholderOf = (key: StyleSetTokenKey) => {
      const defaultHint = getModeInitialValue(key, props.mode);
      return props.mode === 'both' ? '跟随默认' : `默认 ${defaultHint}`;
    };

    return () => {
      const tokenKey = props.tokenKey;
      const definition = TOKEN_CATALOG[tokenKey];
      const placeholder = placeholderOf(tokenKey);

      if (definition.type === 'color') {
        return (
          <div class={colorRowClass}>
            <ElColorPicker v-model={props.model[tokenKey]} show-alpha size="small" class={swatchClass} />
            <ElInput
              v-model={props.model[tokenKey]}
              size="small"
              clearable
              placeholder={props.mode === 'both' ? '留空跟随默认' : placeholder}
            />
          </div>
        );
      }

      if (definition.type === 'select' && definition.options?.length) {
        return (
          <ElSelect
            v-model={props.model[tokenKey]}
            size="small"
            filterable
            allow-create
            clearable
            placeholder={placeholder}
          >
            {definition.options.map((option) => (
              <ElOption key={option} label={option} value={option} />
            ))}
          </ElSelect>
        );
      }

      return <ElInput v-model={props.model[tokenKey]} size="small" clearable placeholder={placeholder} />;
    };
  },
});
