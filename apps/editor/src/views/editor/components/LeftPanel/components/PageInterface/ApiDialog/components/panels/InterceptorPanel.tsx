import { defineComponent, type PropType } from 'vue';
import { InterceptorOnion, InterceptorRuleList } from '@free-code/ui';
import type { RequestInterceptors } from '@free-code/types';
import type { ApiDialogApi } from '../../types';
import { interceptorPanelClass } from '../../styles';
import PreviewCard from '../PreviewCard';

/** 拦截器：生效链预览（默认收起）+ 模块 L1（只读）/ 本接口 L3 / reference 追加后置 */
export default defineComponent({
  name: 'ApiDialogInterceptorPanel',
  props: {
    api: { type: Object as PropType<ApiDialogApi>, required: true },
  },
  setup(props) {
    return () => {
      const api = props.api;
      return (
        <div style={{ display: api.activeTab.value === 'interceptor' ? 'block' : 'none' }}>
          <div class={interceptorPanelClass}>
            <PreviewCard
              title="生效链预览"
              hint="模块 → 页面 → 本接口"
              open={api.onionOpen.value}
              onToggle={() => (api.onionOpen.value = !api.onionOpen.value)}
              lazyBody
            >
              <InterceptorOnion
                flat
                moduleL1={api.moduleInterceptors.value}
                pageL2={api.pageInterceptors.value}
                defL3={api.interfaceInterceptors.value}
                overlay={api.isReference.value ? api.overlayAfterDraft.value : null}
                ifaceName={api.isReference.value ? '接口(模块源)' : api.isSnapshot.value ? '接口(快照)' : '本接口'}
              />
            </PreviewCard>
            {api.moduleInterceptors.value ? (
              <InterceptorRuleList
                caption="模块 L1 拦截器（只读）"
                hint={api.moduleL1Hint.value}
                modelValue={api.moduleInterceptors.value}
                readonly
                contextCandidates={api.interceptorContextCandidates.value}
              />
            ) : null}
            <InterceptorRuleList
              caption={
                api.isReference.value
                  ? '接口级 L3（来自模块 · 只读）'
                  : api.isSnapshot.value
                    ? '接口级 L3（模块快照 · 可修改）'
                    : '本接口拦截器'
              }
              hint={
                api.isReference.value
                  ? '跟随模块接口定义，页面内不可修改'
                  : api.isSnapshot.value
                    ? '导入时复制的模块配置，可随本页需要修改'
                    : '请求发出前 / 响应写回前，仅作用于本接口'
              }
              modelValue={api.interfaceInterceptors.value}
              readonly={api.isReference.value || api.viewOnly.value}
              contextCandidates={api.interceptorContextCandidates.value}
              onUpdate:modelValue={(value: RequestInterceptors | null) => {
                if (!api.isReference.value) api.setInterceptors(value);
              }}
            />
            {api.isReference.value && (
              <InterceptorRuleList
                caption="本页追加后置（仅本页）"
                hint="在模块拦截之后、页面全局之前执行"
                only="after"
                modelValue={api.overlayModel.value}
                readonly={api.viewOnly.value}
                contextCandidates={api.interceptorContextCandidates.value}
                onUpdate:modelValue={api.setOverlay}
              />
            )}
          </div>
        </div>
      );
    };
  },
});
