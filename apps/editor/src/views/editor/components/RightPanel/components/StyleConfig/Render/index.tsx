import { defineComponent } from 'vue';
import type { CSSProperties, PropType } from 'vue';
import AppearanceSection from './components/AppearanceSection';
import CssEditor from './components/CssEditor';
import LayoutSection from './components/LayoutSection';
import TextSection from './components/TextSection';

/**
 * 必须用 defineComponent 拿实例：`cssOpen` 是渲染期状态，普通函数组件每次重渲染会重置。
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
