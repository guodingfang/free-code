import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { segmentGroupClass, segmentItemActiveClass, segmentItemClass, segmentItemIdleClass } from '../../styles';

export interface SegmentOption<T extends string = string> {
  key: T;
  label: string;
}

/** 弹框内的两态切换（单篇导入 / 同步）。Confluence 与语雀共用同一套视觉。 */
export default defineComponent({
  name: 'KnowledgeSegmentSwitch',
  props: {
    options: { type: Array as PropType<SegmentOption[]>, required: true },
    value: { type: String, required: true },
    disabled: { type: Boolean, default: false },
  },
  emits: ['change'],
  setup(props, { emit }) {
    return () => (
      <div class={segmentGroupClass}>
        {props.options.map((item) => (
          <Button
            link
            key={item.key}
            class={cn(segmentItemClass, props.value === item.key ? segmentItemActiveClass : segmentItemIdleClass)}
            disabled={props.disabled}
            onClick={() => emit('change', item.key)}
          >
            {item.label}
          </Button>
        ))}
      </div>
    );
  },
});
