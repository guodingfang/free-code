import { defineComponent, type PropType } from 'vue';
import { Check } from '@free-code/icons';
import { swatchCheckClass, swatchClass, swatchGridClass, swatchSelectedClass } from '../styles';

/** 预置主题色色板：首个为当前明暗模式的默认色 */
export default defineComponent({
  name: 'ThemeSwatchGrid',
  props: {
    colors: { type: Array as PropType<string[]>, required: true },
    /** 当前主色（小写 #rrggbb，未识别为空串） */
    normalizedColor: { type: String, default: '' },
    onPick: { type: Function as PropType<(color: string) => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={swatchGridClass}>
        {props.colors.map((color, index) => {
          const selected = props.normalizedColor === color.toLowerCase();
          const isDefault = index === 0;
          return (
            <button
              type="button"
              key={`${index}-${color}`}
              class={[swatchClass, selected ? swatchSelectedClass : ''].join(' ')}
              style={`background: ${color}; --swatch-color: ${color}`}
              title={isDefault ? `默认主题色 ${color.toUpperCase()}` : color.toUpperCase()}
              aria-label={`使用${isDefault ? '默认' : ''}主题色 ${color.toUpperCase()}`}
              aria-pressed={selected}
              onClick={() => props.onPick(color)}
            >
              {selected ? <Check size={14} strokeWidth={3} class={swatchCheckClass} /> : null}
            </button>
          );
        })}
      </div>
    );
  },
});
