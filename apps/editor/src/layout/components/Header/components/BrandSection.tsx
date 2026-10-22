import { computed, defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { LayoutTemplate } from '@free-code/icons';
import { usePageStore } from '@free-code/store';

const brandClass = 'flex items-center gap-2.5 min-w-0';

const logoClass =
  'flex items-center justify-center w-8.5 h-8.5 mx-2.5 p-0 shrink-0 rounded-[9px] text-primary bg-[var(--el-color-primary-light-9)] border border-[var(--el-color-primary-light-7)] font-[inherit] cursor-pointer transition-[background-color,border-color] duration-150 hover:bg-[var(--el-color-primary-light-8)] hover:border-[var(--el-color-primary-light-5)] active:bg-[var(--el-color-primary-light-7)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--el-color-primary-light-5)]';

const identityClass = 'flex flex-col gap-0.5 min-w-0';

const titleLineClass = 'flex items-center gap-2 min-w-0';

const titleClass =
  'max-w-90 overflow-hidden text-ellipsis whitespace-nowrap text-[14px] font-semibold leading-5 text-foreground-emphasis';

const demoTagClass =
  'shrink-0 h-4.5 px-1.5 rounded-[9px] text-[11px] leading-4.5 text-foreground-secondary bg-background-emphasis';

const moduleLineClass =
  'max-w-90 overflow-hidden text-ellipsis whitespace-nowrap text-[12px] leading-4 text-foreground-secondary';

/** 顶栏左侧：应用标识 + 当前页面身份（页面名 / 模块归属 / 演示模式标记） */
export default defineComponent({
  name: 'HeaderBrandSection',
  props: {
    pageId: {
      type: String,
      default: '',
    },
  },
  emits: ['openInspector'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const pageTitle = computed(() => pageStore.pageName || '未命名页面');
    const moduleLabel = computed(() => pageStore.moduleName || pageStore.moduleId || '未归属模块');

    return () => (
      <div class={brandClass}>
        <ElTooltip content="页面体检：结构与依赖检查" placement="bottom" show-after={200}>
          <button type="button" class={logoClass} aria-label="打开页面体检" onClick={() => emit('openInspector')}>
            <LayoutTemplate size={18} />
          </button>
        </ElTooltip>
        <div class={identityClass}>
          <div class={titleLineClass}>
            <span class={titleClass} title={pageTitle.value}>
              {pageTitle.value}
            </span>
            {props.pageId ? null : <span class={demoTagClass}>演示模式</span>}
          </div>
          <span class={moduleLineClass} title={moduleLabel.value}>
            {moduleLabel.value}
          </span>
        </div>
      </div>
    );
  },
});
