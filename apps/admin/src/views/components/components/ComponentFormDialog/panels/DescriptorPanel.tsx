import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import Info from '~icons/lucide/info';
import { JsonViewer } from '@free-code/ui';
import { formBodyClass, sectionDescClass } from '@/style/detail-layout';

export default defineComponent({
  name: 'ComponentDescriptorPanel',
  props: {
    schema: { type: Object as PropType<Record<string, unknown> | null>, default: null },
    loading: { type: Boolean, default: false },
    isSystemLike: { type: Boolean, default: true },
  },
  setup(props) {
    return () => {
      if (!props.isSystemLike) {
        return (
          <div class={formBodyClass}>
            <div class="flex items-start gap-3 rounded-lg border border-dashed border-border-light bg-background-subtle px-4 py-3.5">
              <Info class="mt-0.5 size-4 shrink-0 text-foreground-secondary" />
              <div class="flex flex-col gap-0.5">
                <span class="text-[13px] font-medium text-foreground-emphasis">组合结构由编辑器维护</span>
                <span class={sectionDescClass}>content 通过编辑器画布的「存为组合组件」写入，这里只修改元数据。</span>
              </div>
            </div>
          </div>
        );
      }
      return (
        <div class="min-h-0 flex-1 px-6 py-4" v-loading={props.loading} element-loading-text="加载 Schema…">
          <JsonViewer
            value={props.schema}
            height="100%"
            boxed={false}
            expandDepth={4}
            expandable={false}
            title="组件 Schema"
          />
        </div>
      );
    };
  },
});
