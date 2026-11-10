import { defineComponent } from 'vue';
import { ElEmpty } from 'element-plus';
import { JsonViewer } from '@free-code/ui';
import { countOf } from '../constants';

export default defineComponent({
  name: 'ComponentJsonPanel',
  props: {
    value: { type: null, default: undefined },
    emptyText: { type: String, default: '暂无数据' },
  },
  setup(props) {
    return () =>
      countOf(props.value) ? (
        <JsonViewer value={props.value} expandDepth={1} boxed height="420px" />
      ) : (
        <div class="flex h-[240px] items-center justify-center">
          <ElEmpty description={props.emptyText} image-size={64} />
        </div>
      );
  },
});
