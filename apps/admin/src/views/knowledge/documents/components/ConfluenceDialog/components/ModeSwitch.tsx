import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { Button } from '@free-code/ui';
import { cn } from '@/utils/cn';
import { segmentGroupClass, segmentItemActiveClass, segmentItemClass, segmentItemIdleClass } from '../../../../styles';
import { MODE_OPTIONS, type ConfluenceMode } from '../constants';

export default defineComponent({
  name: 'ConfluenceModeSwitch',
  props: {
    mode: { type: String as PropType<ConfluenceMode>, required: true },
    disabled: { type: Boolean, default: false },
  },
  emits: ['change'],
  setup(props, { emit }) {
    return () => (
      <div class={segmentGroupClass}>
        {MODE_OPTIONS.map((item) => (
          <Button
            link
            key={item.key}
            class={cn(segmentItemClass, props.mode === item.key ? segmentItemActiveClass : segmentItemIdleClass)}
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
