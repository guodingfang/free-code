import { defineAsyncComponent, defineComponent } from 'vue';
import { ElEmpty } from 'element-plus';
import { Button } from '@free-code/ui';
import { codeChipClass } from '@/style/detail-layout';
import { cn } from '@/utils/cn';
import {
  detailPreClass,
  segmentGroupClass,
  segmentItemActiveClass,
  segmentItemClass,
  segmentItemIdleClass,
} from '../../../../styles';

/** 原文预览与正文编辑器共用 md-editor 异步 chunk，只在「原文」分区渲染时加载 */
const MarkdownPreview = defineAsyncComponent(() => import('../../../../components/MarkdownPreview'));

export default defineComponent({
  name: 'DocumentContentPanel',
  props: {
    text: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    version: { type: Number, default: undefined },
    view: { type: String as () => 'preview' | 'source', default: 'preview' },
  },
  emits: ['update:view'],
  setup(props, { emit }) {
    return () => (
      <div class="flex flex-col gap-3">
        <div class="flex flex-wrap items-center justify-between gap-2">
          <div class="flex flex-wrap items-center gap-2 text-[12px] leading-5 text-foreground-secondary">
            <span class={codeChipClass}>{props.version != null ? `v${props.version}` : '当前版本'}</span>
            {props.text ? <span>{props.text.length.toLocaleString()} 字符</span> : null}
          </div>
          <div class={segmentGroupClass} role="tablist">
            <Button
              link
              role="tab"
              aria-selected={props.view === 'preview'}
              class={cn(segmentItemClass, props.view === 'preview' ? segmentItemActiveClass : segmentItemIdleClass)}
              onClick={() => emit('update:view', 'preview')}
            >
              预览
            </Button>
            <Button
              link
              role="tab"
              aria-selected={props.view === 'source'}
              class={cn(segmentItemClass, props.view === 'source' ? segmentItemActiveClass : segmentItemIdleClass)}
              onClick={() => emit('update:view', 'source')}
            >
              Markdown
            </Button>
          </div>
        </div>
        <div v-loading={props.loading}>
          {props.text ? (
            props.view === 'preview' ? (
              <MarkdownPreview modelValue={props.text} />
            ) : (
              <pre class={[detailPreClass, 'max-h-none!']}>{props.text}</pre>
            )
          ) : props.loading ? (
            <div class="min-h-[200px]" />
          ) : (
            <div class="flex min-h-[200px] items-center justify-center">
              <ElEmpty description="该版本暂无正文" />
            </div>
          )}
        </div>
      </div>
    );
  },
});
