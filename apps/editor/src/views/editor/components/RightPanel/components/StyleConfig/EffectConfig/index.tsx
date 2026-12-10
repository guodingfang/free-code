import { defineComponent } from 'vue';
import { EFFECT_PRESET_META, EFFECT_TYPES } from '@free-code/types';
import { Plus } from '@free-code/icons';
import { addButtonClass } from '../../common';
import CollapsibleSection from '../../common/CollapsibleSection';
import EffectCard from './components/EffectCard';
import { useEffects } from './composables/useEffects';
import { hintClass, rootClass, toolbarClass } from './styles';

/**
 * 元素交互效果面板：添加水波纹 / 边框流光，配置触发方式与 token 覆盖。
 */
export default defineComponent({
  name: 'EffectConfig',
  setup() {
    const api = useEffects();

    return () => (
      <div class={rootClass}>
        <CollapsibleSection title="交互效果" ownerKey="style">
          <div class={toolbarClass}>
            {EFFECT_TYPES.map((type) => (
              <button
                key={type}
                type="button"
                class={addButtonClass}
                disabled={api.usedTypes.value.has(type)}
                title={api.usedTypes.value.has(type) ? '已添加' : `添加${EFFECT_PRESET_META[type].label}`}
                onClick={() => api.addEffect(type)}
              >
                <Plus size={13} strokeWidth={2} />
                {EFFECT_PRESET_META[type].label}
              </button>
            ))}
          </div>

          {api.effects.value.length === 0 && <div class={hintClass}>暂未配置效果。添加后立即在画布生效。</div>}

          {api.effects.value.map((effect, index) => (
            <EffectCard key={`${effect.type}-${index}`} api={api} effect={effect} index={index} />
          ))}

          <div class={hintClass}>配置后立即在画布生效，各效果的触发方式见卡片；配置随页面保存。</div>
        </CollapsibleSection>
      </div>
    );
  },
});
