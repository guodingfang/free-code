import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import type { LegendEntry } from '../constants';
import { legend, legendItem } from '../styles';

/** 连线语义图例（总览 / 字段映射用） */
export default defineComponent({
  name: 'FlowLegend',
  props: {
    entries: { type: Array as PropType<LegendEntry[]>, required: true },
  },
  setup(props) {
    return () => (
      <div class={legend}>
        {props.entries.map((entry) => (
          <span class={legendItem} key={entry.label}>
            <span
              style={{
                width: '16px',
                height: '0',
                borderTop: `2px ${entry.dashed ? 'dashed' : 'solid'} ${entry.color}`,
              }}
            />
            {entry.label}
          </span>
        ))}
      </div>
    );
  },
});
