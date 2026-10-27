import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { useRouter } from 'vue-router';
import { ElButton } from 'element-plus';
import { Delete, Plus } from '@element-plus/icons-vue';

/** 表格工具条：新建页面 / 回收站 */
export default defineComponent({
  name: 'PageToolbar',
  props: {
    onCreate: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const router = useRouter();

    return () => (
      <>
        <ElButton type="primary" onClick={props.onCreate}>
          <Plus />
          新建页面
        </ElButton>
        <ElButton link type="warning" onClick={() => router.push('/admin/pages/trash')}>
          <Delete />
          回收站
        </ElButton>
      </>
    );
  },
});
