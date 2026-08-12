import { defineComponent, PropType, Ref } from 'vue';
import { mixColor } from '@free-code/utils';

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

      // 读取目标元素上的背景色 CSS 变量，作为 light-* 混合目标
      // 浅色模式 ≈ #fff → 等价于 getLightColor；深色模式 ≈ 暗色 → 产生暗色调变体
      const bgColor = getComputedStyle(el).getPropertyValue('--background-color').trim() || '#ffffff';
      // 前景强调色：浅色=黑/深色=白，用于 dark-2 的混合目标
      const fgColor = getComputedStyle(el).getPropertyValue('--foreground-color-emphasis').trim() || '#000000';

      el?.style.setProperty(`--el-color-${props.type}`, props?.color);

      for (let i = 1; i <= 9; i++) {
        const level = i / 10;
        const lightColor = mixColor(props.color, bgColor, level);
        if (lightColor) {
          el?.style.setProperty(`--el-color-${props.type}-light-${i}`, lightColor);
        }
      }

      const dark2 = mixColor(props.color, fgColor, 0.2);
      if (dark2) {
        el?.style.setProperty(`--el-color-${props.type}-dark-2`, dark2);
      }
    };

    expose({ updateTheme });
    return () => <>{slots?.default?.()}</>;
  },
});
