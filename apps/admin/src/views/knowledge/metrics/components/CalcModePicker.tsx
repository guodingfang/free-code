import { computed, defineComponent, useId } from 'vue';
import type { PropType } from 'vue';
import type { KnowledgeCalcMode } from '@/api';
import { CALC_MODE_DESCRIPTION, CALC_MODE_LABEL } from '../../constants';

const MODES: KnowledgeCalcMode[] = ['remote', 'local', 'metric_service'];

/**
 * 计算方式三选一：卡片比下拉框多带一句模式说明，切换后下方配置区随之变化。
 */
export default defineComponent({
  name: 'CalcModePicker',
  props: {
    modelValue: { type: String as PropType<KnowledgeCalcMode>, default: 'remote' },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const groupName = `calc-mode-${useId()}`;
    const modes = computed(() => MODES);

    return () => (
      <div class="grid grid-cols-3 gap-2 max-[640px]:grid-cols-1" role="radiogroup" aria-label="计算方式">
        {modes.value.map((mode) => (
          <label key={mode} class="relative block cursor-pointer">
            <input
              type="radio"
              class="peer sr-only"
              name={groupName}
              value={mode}
              checked={props.modelValue === mode}
              onChange={() => emit('update:modelValue', mode)}
            />
            <span class="flex h-full flex-col gap-1 rounded-base border border-border-light bg-background-subtle/40 px-3 py-2.5 transition-colors peer-checked:border-primary peer-checked:bg-primary/10 peer-focus-visible:ring-2 peer-focus-visible:ring-primary/40">
              <span class="text-[13px] font-medium text-foreground-emphasis">{CALC_MODE_LABEL[mode]}</span>
              <span class="text-[11px] leading-4 text-foreground-secondary">{CALC_MODE_DESCRIPTION[mode]}</span>
            </span>
          </label>
        ))}
      </div>
    );
  },
});
