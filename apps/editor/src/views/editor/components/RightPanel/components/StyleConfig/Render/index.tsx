import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import AppearanceSection from './components/AppearanceSection';
import CssEditor from './components/CssEditor';
import LayoutSection from './components/LayoutSection';
import TextSection from './components/TextSection';

/**
 * 样式面板主体。
 *
 * 必须用 defineComponent 拿组件实例：`cssOpen` 是渲染期交互状态，
 * 若沿用普通函数组件，每次重渲染都会重新 `ref(false)`，点击后立刻被重置回收起。
 */
export default defineComponent({
  name: 'StyleRender',
  props: {
    scopeCss: { type: String, default: '' },
    formData: { type: Object as PropType<CSSProperties>, default: () => ({}) },
    onUpdateScopeCss: {
      type: Function as PropType<(value: string) => void>,
      required: true,
    },
  },
  setup(props) {
    return () => (
      <div class="flex flex-col pb-4">
        <LayoutSection formData={props.formData} />
        <AppearanceSection formData={props.formData} />
        <TextSection formData={props.formData} />
        <CssEditor scopeCss={props.scopeCss} onUpdateScopeCss={props.onUpdateScopeCss} />
      </div>
    );
  },
});
