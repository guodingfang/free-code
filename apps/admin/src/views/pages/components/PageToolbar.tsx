import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { useRouter } from 'vue-router';
import Delete from '~icons/lucide/trash-2';
import Plus from '~icons/lucide/plus';

/** 表格工具条：新建页面 / 回收站 */
export default defineComponent({
  name: 'PageToolbar',
  props: {
    onCreate: { type: Function as PropType<() => void>, required: true },
  },
  setup(props) {
    const router = useRouter();

    return () => (
      <div class="flex items-center gap-2">
        <Button type="primary" onClick={props.onCreate}>
          <Plus />
          新建页面
        </Button>
        <Button link type="warning" onClick={() => router.push('/admin/pages/trash')}>
          <Delete />
          回收站
        </Button>
      </div>
    );
  },
});
