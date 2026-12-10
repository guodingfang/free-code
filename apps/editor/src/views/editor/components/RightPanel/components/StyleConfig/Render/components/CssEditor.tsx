import { computed, defineAsyncComponent, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { Code2, ChevronDown } from '@free-code/icons';
import CollapsibleSection from '../../../common/CollapsibleSection';
import { rowClass, hintClass, cardClass } from '../../../common/panelUi';
import { cn } from '@/utils/cn';
import { cssToggleClass } from '../styles';
import { hasDeclarations } from '../utils';

const CodeEditor = defineAsyncComponent(() =>
  import('@free-code/ui/src/CodeEditor').then((module) => module.CodeEditor),
);

/** 自定义 CSS 分区：折叠的作用域样式编辑器 */
export default defineComponent({
  name: 'StyleCssEditor',
  props: {
    scopeCss: { type: String, default: '' },
    onUpdateScopeCss: {
      type: Function as PropType<(value: string) => void>,
      required: true,
    },
  },
  setup(props) {
    // 自定义 CSS 是低频操作：默认收起，避免 200px 编辑器把布局/外观挤到需要滚动才能看到；
    // 但选中一个已经写过作用域样式的组件时自动展开，否则用户会以为 CSS 丢了。
    const cssOpen = ref(hasDeclarations(props.scopeCss));
    const cssEdited = computed(() => hasDeclarations(props.scopeCss));

    watch(
      () => props.scopeCss,
      (value) => {
        if (hasDeclarations(value)) cssOpen.value = true;
      },
    );

    return () => (
      <CollapsibleSection title="自定义 CSS" ownerKey="style">
        <div class={rowClass}>
          <div class={cardClass}>
            <button
              type="button"
              class={cssToggleClass}
              aria-expanded={cssOpen.value}
              onClick={() => (cssOpen.value = !cssOpen.value)}
            >
              <span class="flex items-center gap-1.5 min-w-0">
                <Code2 size={13} strokeWidth={1.9} class="shrink-0 text-foreground-secondary" />
                <span class="overflow-hidden text-ellipsis whitespace-nowrap">作用域样式</span>
                {cssEdited.value ? <span class="shrink-0 w-1.5 h-1.5 rounded-full bg-primary" /> : null}
              </span>
              <ChevronDown
                size={14}
                strokeWidth={1.9}
                class={cn(
                  'shrink-0 text-foreground-secondary transition-transform duration-150',
                  cssOpen.value ? 'rotate-180' : '',
                )}
              />
            </button>
            {cssOpen.value ? (
              <div class="border-t border-border-light">
                <CodeEditor
                  language="css"
                  height="180px"
                  modelValue={props.scopeCss}
                  onUpdate:modelValue={props.onUpdateScopeCss}
                />
              </div>
            ) : null}
          </div>
          <div class={cn(hintClass, 'mt-1.5')}>
            只作用于当前组件；CSS 变量与样式面板共用同一套 token，保存时一并写入。
          </div>
        </div>
      </CollapsibleSection>
    );
  },
});
