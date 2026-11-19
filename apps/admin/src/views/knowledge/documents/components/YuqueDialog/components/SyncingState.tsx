import { defineComponent } from 'vue';
import LoaderCircle from '~icons/lucide/loader-circle';
import { fieldHintClass, mutedClass } from '../../../../styles';
import { formatElapsed } from '../constants';

export default defineComponent({
  name: 'YuqueSyncingState',
  props: {
    namespace: { type: String, default: '' },
    /** 跨批累计的「已处理 N / 共 M」 */
    progressText: { type: String, default: '' },
    limit: { type: Number, default: 0 },
    batches: { type: Number, default: 0 },
    elapsed: { type: Number, default: 0 },
  },
  setup(props) {
    return () => (
      <div class="flex flex-col items-center gap-3 py-16">
        <LoaderCircle class="size-7 animate-spin text-primary" />
        <span class="text-[14px] font-medium text-foreground-emphasis">正在同步 {props.namespace || '语雀知识库'}</span>
        <span class="text-[13px] tabular-nums text-foreground">{props.progressText}</span>
        <span class={mutedClass}>
          已用时 {formatElapsed(props.elapsed)}，每批最多 {props.limit} 篇
          {props.batches > 1 ? ` · 已完成 ${props.batches} 批` : ''}
        </span>
        {/* 后端确认：同步跑在请求线程内，客户端断开不会中断已开始的批次，所以不必要求保持弹窗 */}
        <span class={fieldHintClass}>未跑完会自动续扫。中途关闭页面服务端仍会跑完当前批次，进度可到任务记录查看</span>
      </div>
    );
  },
});
