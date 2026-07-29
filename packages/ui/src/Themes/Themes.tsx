import { defineComponent, PropType, Ref } from 'vue';
import { getLightColor, getDarkColor } from '@free-code/utils';

export interface ThemesProps {
  elementRef?: Ref<HTMLElement>;
  type: 'primary' | 'success' | 'warning' | 'danger' | 'info';
  color: string;
}

export default defineComponent({
  props: {
    elementRef: {
      type: Object as PropType<ThemesProps['elementRef']>,
      default: () => document.documentElement,
    },
    type: {
      type: String as PropType<ThemesProps['type']>,
      default: 'primary',
    },
    color: {
      type: String as PropType<ThemesProps['color']>,
      default: '#409eff',
    },
  },
  setup(props: ThemesProps, { slots, expose }) {
    const updateTheme = () => {
      const el = props?.elementRef?.value || document.documentElement;

      el?.style.setProperty(`--el-color-${props.type}`, props?.color);
      el?.style.setProperty(`--el-color-${props.type}-dark-2`, `${getDarkColor(props.color, 2 / 10)}`);

      for (let i = 1; i <= 9; i++) {
        el?.style.setProperty(`--el-color-${props.type}-light-${i}`, `${getLightColor(props.color, i / 10)}`);
      }
    };

    expose({ updateTheme });
    return () => <>{slots?.default?.()}</>;
  },
});
