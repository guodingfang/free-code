import { defineComponent } from 'vue';
import CompositeAssetList from '@/components/CompositeAssetList';

/** 业务组件面板：已发布的业务组件，拖入或点击添加到页面 */
export default defineComponent({
  name: 'BusinessElement',
  setup() {
    return () => <CompositeAssetList emptyTitle="暂无已发布的业务组件" />;
  },
});
