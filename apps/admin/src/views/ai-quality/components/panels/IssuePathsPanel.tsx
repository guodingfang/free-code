import { computed, defineComponent, PropType } from 'vue';
import { cn } from '@/utils/cn';
import { panelCardClass, panelDescClass, panelHeaderClass, panelHeaderMainClass, panelTitleClass } from '../../styles';
import { rowClass, tinyClass, valueClass } from './text';

const IssuePathsPanel = defineComponent({
  name: 'AiQualityIssuePathsPanel',
  props: {
    items: { type: Array as PropType<Array<{ item: string; count: number }>>, default: () => [] },
    onJump: { type: Function as PropType<(tab: string) => void>, default: undefined },
  },
  setup(props) {
    const top = computed(() => props.items.slice(0, 10));
    return () => (
      <section class={panelCardClass}>
        <header class={panelHeaderClass}>
          <div class={panelHeaderMainClass}>
            <div class="min-w-0">
              <h3 class={panelTitleClass}>高频问题属性</h3>
              <p class={panelDescClass}>出现次数最多的校验问题；前 10 条</p>
            </div>
          </div>
          {props.onJump ? (
            <button
              type="button"
              class="shrink-0 cursor-pointer border-0 bg-transparent p-0 text-[11.5px] text-primary"
              onClick={() => props.onJump?.('evolve')}
            >
              查组件契约 →
            </button>
          ) : null}
        </header>
        <div class="mt-3 flex flex-col gap-1">
          {top.value.length === 0 ? (
            <p class={tinyClass}>窗口内没有校验问题。</p>
          ) : (
            top.value.map((row) => (
              <div key={row.item} class={rowClass}>
                <span
                  class="min-w-0 flex-1 truncate font-mono text-[11px] leading-4 text-foreground-secondary"
                  title={row.item}
                >
                  {row.item}
                </span>
                <span class={valueClass}>{row.count}</span>
              </div>
            ))
          )}
        </div>
      </section>
    );
  },
});

export default IssuePathsPanel;
