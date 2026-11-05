import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElTag } from 'element-plus';

export type StaleReason = 'missing' | 'unreachable' | null | undefined;

/**
 * 关联目标的失效标记。missing 才允许引导清理，unreachable 只能提示稍后刷新，
 * 两种语义混成一个红色 Tag 会让人误删仍然有效的关联。
 */
export default defineComponent({
  name: 'StaleTag',
  props: {
    stale: { type: Boolean, default: false },
    staleReason: { type: String as PropType<StaleReason>, default: null },
  },
  setup(props) {
    return () => {
      if (!props.stale) return null;
      const missing = props.staleReason !== 'unreachable';
      return (
        <ElTag size="small" type={missing ? 'danger' : 'warning'}>
          {missing ? '已失效' : '暂时无法确认'}
        </ElTag>
      );
    };
  },
});
