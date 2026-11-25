import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import Info from '~icons/lucide/info';
import ExternalLink from '~icons/lucide/external-link';
import { Button, JsonViewer } from '@free-code/ui';
import { openCompositeEditor } from '@/utils/open';
import { formBodyClass, sectionDescClass } from '@/style/detail-layout';

export default defineComponent({
  name: 'ComponentDescriptorPanel',
  props: {
    schema: { type: Object as PropType<Record<string, unknown> | null>, default: null },
    loading: { type: Boolean, default: false },
    isSystemLike: { type: Boolean, default: true },
    /** 组合组件：内容在编辑器画布上编辑，这里只给入口 */
    componentId: { type: String, default: '' },
  },
  setup(props) {
    return () => {
      if (!props.isSystemLike) {
        return (
          <div class={formBodyClass}>
            <div class="flex items-start gap-3 rounded-lg border border-dashed border-border-light bg-background-subtle px-4 py-3.5">
              <Info class="mt-0.5 size-4 shrink-0 text-foreground-secondary" />
              <div class="flex flex-1 flex-col gap-1">
                <span class="text-[13px] font-medium text-foreground-emphasis">组合结构在编辑器里编辑</span>
                <span class={sectionDescClass}>
                  组合结构存在资产 content 里，要进编辑器改，保存后写回资产；之后新插入的实例才用新结构。
                </span>
              </div>
              <Button
                icon={ExternalLink}
                disabled={!props.componentId}
                onClick={() => props.componentId && openCompositeEditor(props.componentId)}
              >
                编辑内容
              </Button>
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
