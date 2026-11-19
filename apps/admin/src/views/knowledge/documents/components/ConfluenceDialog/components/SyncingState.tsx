import { defineComponent } from 'vue';
import LoaderCircle from '~icons/lucide/loader-circle';
import { fieldHintClass, mutedClass } from '../../../../styles';
import { formatElapsed } from '../constants';

export default defineComponent({
  name: 'ConfluenceSyncingState',
  props: {
    spaceKey: { type: String, default: '' },
    activeStart: { type: Number, default: 0 },
    limit: { type: Number, default: 0 },
    elapsed: { type: Number, default: 0 },
  },
  setup(props) {
    return () => (
      <div class="flex flex-col items-center gap-3 py-16">
        <LoaderCircle class="size-7 animate-spin text-primary" />
        <span class="text-[14px] font-medium text-foreground-emphasis">
          正在同步空间 {props.spaceKey}
          {props.activeStart > 0 ? `（从游标 ${props.activeStart} 继续）` : ''}
        </span>
        <span class={mutedClass}>
          已用时 {formatElapsed(props.elapsed)}，本次最多扫描 {props.limit} 页
        </span>
        <span class={fieldHintClass}>同步是同步接口，可能需要几分钟；中途关闭页面可能收不到本次结果</span>
      </div>
    );
  },
});
