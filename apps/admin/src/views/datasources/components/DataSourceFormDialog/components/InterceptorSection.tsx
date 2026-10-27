import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { RequestInterceptors } from '@free-code/types';
import { InterceptorConfigEntry } from '@free-code/ui';
import { interceptorHintClass } from '../styles';
import Section from './Section';

/** api 类型：接口级（L3）请求拦截器 */
export default defineComponent({
  name: 'DataSourceInterceptorSection',
  props: {
    draft: { type: Object as PropType<RequestInterceptors | null>, default: null },
    onUpdateDraft: { type: Function as PropType<(value: RequestInterceptors | null) => void>, required: true },
  },
  setup(props) {
    return () => (
      <Section title="请求拦截器">
        <div>
          <div class={interceptorHintClass}>
            接口级（L3）：页面引用本模块数据源时，前置/后置为模块权威（页面只读，仅可追加页面后置）。
          </div>
          <InterceptorConfigEntry
            caption="接口级拦截器"
            modelValue={props.draft}
            onUpdate:modelValue={(value: RequestInterceptors | null) => props.onUpdateDraft(value)}
          />
        </div>
      </Section>
    );
  },
});
