import { defineComponent } from 'vue';

const card = 'text-[12px] leading-5 text-foreground';
const header = 'flex items-baseline gap-2';
const title = 'min-w-0 flex-1 truncate text-[13px] leading-5 font-medium text-foreground-emphasis';
const codePill = 'shrink-0 rounded-[4px] bg-muted px-1.5 py-px font-mono text-[10px] leading-4 text-muted-foreground';
const description = 'mt-1 text-[12px] leading-[18px] break-all text-muted-foreground';
const meta = 'mt-1.5 text-[11px] leading-4 text-muted-foreground';
/** 副标题 + 内容区之间用细分隔线，卡片里再多信息也不糊成一片 */
const body = 'mt-2.5 border-t border-border-light pt-2.5';

/**
 * 左侧面板行的 hover 详情卡：标题行（名称 + 编码胶囊）+ 描述 + 统计行 + 自定义内容。
 * 内容不自带宽度，宽度由 ElPopover 的 width 决定。
 */
export default defineComponent({
  name: 'DetailCard',
  props: {
    title: { type: String, required: true },
    code: { type: String, default: '' },
    description: { type: String, default: '' },
    meta: { type: String, default: '' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={card}>
        <div class={header}>
          <span class={title}>{props.title}</span>
          {props.code ? <span class={codePill}>{props.code}</span> : null}
        </div>
        {props.description ? <div class={description}>{props.description}</div> : null}
        {props.meta ? <div class={meta}>{props.meta}</div> : null}
        {slots.default ? <div class={body}>{slots.default()}</div> : null}
      </div>
    );
  },
});
