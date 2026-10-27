import { defineComponent, ref } from 'vue';
import { ChevronDown } from '@free-code/icons';
import { JsonViewer } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { cardClass } from '../../common';
import { jsonHeaderClass } from '../styles';

/** 数据预览折叠卡：标题 + 概要 + 200px JSON 区 */
export default defineComponent({
  name: 'PanelJsonViewer',
  props: {
    title: { type: String, required: true },
    meta: { type: String, default: '' },
    /** 任意 JSON 值（数组 / 对象 / 标量），不做运行时类型校验 */
    value: { default: null as unknown },
    defaultOpen: { type: Boolean, default: true },
  },
  setup(props) {
    const open = ref(props.defaultOpen);
    return () => (
      <div class={cardClass}>
        <button
          type="button"
          class={jsonHeaderClass}
          aria-expanded={open.value}
          onClick={() => (open.value = !open.value)}
        >
          <span class="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{props.title}</span>
          {props.meta ? (
            <span class="shrink-0 font-normal text-[10.5px] text-foreground-disabled">{props.meta}</span>
          ) : null}
          <ChevronDown
            size={14}
            strokeWidth={1.9}
            class={cn(
              'shrink-0 text-foreground-secondary transition-transform duration-150',
              open.value ? 'rotate-180' : '',
            )}
          />
        </button>
        {open.value ? (
          <div class="border-t border-border-light" style={{ height: '200px' }}>
            <JsonViewer value={props.value} boxed />
          </div>
        ) : null}
      </div>
    );
  },
});
