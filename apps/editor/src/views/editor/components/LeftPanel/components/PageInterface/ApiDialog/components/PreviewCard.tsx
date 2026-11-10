import { defineComponent, type PropType } from 'vue';
import { ElIcon } from 'element-plus';
import { ArrowDown } from '@element-plus/icons-vue';
import { cn } from '@/utils/cn';
import {
  chevronClass,
  previewBodyClass,
  previewCardClass,
  previewHeadClass,
  previewHintClass,
  previewTitleClass,
  previewToggleClass,
} from '../styles';

/**
 * 可折叠卡片；`lazyBody=false` 时正文常驻（表单不丢状态），true 才在展开时挂载。
 */
export default defineComponent({
  name: 'ApiDialogPreviewCard',
  props: {
    title: { type: String, required: true },
    hint: { type: String, default: '' },
    open: { type: Boolean, default: false },
    onToggle: { type: Function as PropType<() => void>, required: true },
    cardClass: { type: String, default: '' },
    lazyBody: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const toggle = () => props.onToggle();
    const onKeydown = (event: KeyboardEvent) => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      toggle();
    };

    return () => (
      <div class={cn(previewCardClass, props.cardClass)}>
        <div class={previewHeadClass} role="button" tabindex={0} onClick={toggle} onKeydown={onKeydown}>
          <span class={previewTitleClass}>{props.title}</span>
          <span class={previewHintClass}>{props.hint}</span>
          <span class={previewToggleClass}>
            {props.open ? '收起' : '展开'}
            <ElIcon size={12} class={chevronClass(props.open)}>
              <ArrowDown />
            </ElIcon>
          </span>
        </div>
        {props.lazyBody ? (
          props.open ? (
            <div class={previewBodyClass}>{slots.default?.()}</div>
          ) : null
        ) : (
          <div class={previewBodyClass} style={{ display: props.open ? 'block' : 'none' }}>
            {slots.default?.()}
          </div>
        )}
      </div>
    );
  },
});
