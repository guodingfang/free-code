import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { RequestInterceptors } from '@free-code/types';
import { InterceptorConfigEntry } from '@free-code/ui';
import { formBodyClass } from '../../styles';

/** 请求拦截器分区：模块级 L1 拦截器（所有环境共用一套） */
export default defineComponent({
  name: 'ModuleInterceptorsPanel',
  props: {
    draft: { type: Object as PropType<RequestInterceptors | null>, default: null },
    onUpdateDraft: { type: Function as PropType<(value: RequestInterceptors | null) => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={formBodyClass}>
        <div class="flex max-w-180 flex-col gap-3">
          <div class="space-y-1 text-xs leading-4.5 text-foreground-secondary">
            <div>模块级 L1 拦截器，对引用本模块数据源（reference）的页面生效，所有环境共用一套。</div>
            <div>运行时按「L1 模块 → L2 页面 → L3 接口」顺序执行，后置拦截反向折返。</div>
          </div>
          <InterceptorConfigEntry
            caption="L1 模块级"
            modelValue={props.draft}
            onUpdate:modelValue={(value: RequestInterceptors | null) => props.onUpdateDraft(value)}
          />
        </div>
      </div>
    );
  },
});
