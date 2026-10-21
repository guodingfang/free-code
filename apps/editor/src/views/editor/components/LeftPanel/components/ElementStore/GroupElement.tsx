import { defineComponent } from 'vue';
import CompositeAssetList from '@/components/CompositeAssetList';

/** 组合组件面板：已发布的组合组件，拖入或点击添加到页面 */
export default defineComponent({
  name: 'CustomElement',
  setup() {
    return () => <CompositeAssetList emptyTitle="暂无已发布的组合组件" />;
  },
});
