import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElCollapse, ElCollapseItem, ElColorPicker, ElInput } from 'element-plus';
import { EFFECT_PRESET_META, isEffectType } from '@free-code/types';
import type { EffectConfig } from '@free-code/types';
import type { EffectsApi } from '../composables/useEffects';
import { cardBodyClass, tokenLabelClass, tokenRowClass } from '../styles';
import { TOKEN_DEF_MAP } from '../utils';

/** 效果参数覆盖：按预设声明逐项覆盖 token，留空继承默认值 */
export default defineComponent({
  name: 'EffectTokenOverrideRows',
  props: {
    api: { type: Object as PropType<EffectsApi>, required: true },
    effect: { type: Object as PropType<EffectConfig>, required: true },
    index: { type: Number, required: true },
  },
  setup(props) {
    return () => {
      if (!isEffectType(props.effect.type)) return null;
      const meta = EFFECT_PRESET_META[props.effect.type];
      return (
        <div class="border-t border-border-light">
          <ElCollapse>
            <ElCollapseItem name={`tokens-${props.index}`} title="参数覆盖">
              <div class={cardBodyClass}>
                {meta.tokenKeys.map((key) => {
                  const def = TOKEN_DEF_MAP.get(key);
                  const value = props.effect.tokens?.[key] || '';
                  return (
                    <div key={key} class={tokenRowClass}>
                      <span class={tokenLabelClass}>{def?.label || key}</span>
                      <ElInput
                        modelValue={value}
                        placeholder={def ? `默认 ${def.defaultLight}` : '留空继承'}
                        clearable
                        onUpdate:modelValue={(nextValue: string) =>
                          props.api.setTokenOverride(props.index, key, nextValue)
                        }
                      />
                      {def?.type === 'color' && (
                        <ElColorPicker
                          class="w-8 shrink-0"
                          modelValue={value}
                          onUpdate:modelValue={(nextValue: string | null) =>
                            props.api.setTokenOverride(props.index, key, nextValue || '')
                          }
                        />
                      )}
                    </div>
                  );
                })}
              </div>
            </ElCollapseItem>
          </ElCollapse>
        </div>
      );
    };
  },
});
