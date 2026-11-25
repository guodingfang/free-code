import { defineComponent, PropType, ref } from 'vue';
import ChevronDown from '~icons/lucide/chevron-down';
import ChevronRight from '~icons/lucide/chevron-right';
import { panelCardClass, panelTitleClass } from '../../styles';
import { labelClass, tinyClass } from './text';

const titleNoteClass = 'text-[11px] leading-4 text-foreground-disabled';

const DiagnosticsFold = defineComponent({
  name: 'AiQualityDiagnosticsFold',
  props: {
    items: {
      type: Array as PropType<Array<{ key: string; label: string; value: string; hint: string }>>,
      default: () => [],
    },
  },
  setup(props) {
    const open = ref(false);
    return () => (
      <section class={panelCardClass}>
        <button
          type="button"
          class="flex w-full cursor-pointer items-center gap-2 border-0 bg-transparent p-0 text-left font-[inherit]"
          onClick={() => (open.value = !open.value)}
        >
          {open.value ? (
            <ChevronDown class="size-3.5 text-foreground-disabled" />
          ) : (
            <ChevronRight class="size-3.5 text-foreground-disabled" />
          )}
          <span class={panelTitleClass}>诊断</span>
          <span class={titleNoteClass}>次要指标，不进首屏</span>
        </button>
        {open.value ? (
          <div class="mt-3 grid grid-cols-1 gap-2 sm:grid-cols-3">
            {props.items.map((item) => (
              <div key={item.key} class="flex flex-col gap-0.5 rounded-base bg-background-subtle/60 px-3 py-2">
                <span class={labelClass}>{item.label}</span>
                <span class="text-[15px] font-semibold leading-5 tabular-nums text-foreground-emphasis">
                  {item.value}
                </span>
                <span class={tinyClass}>{item.hint}</span>
              </div>
            ))}
          </div>
        ) : null}
      </section>
    );
  },
});

export default DiagnosticsFold;
