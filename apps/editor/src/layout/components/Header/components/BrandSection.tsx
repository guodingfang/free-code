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

/** 顶栏左侧：应用标识 + 当前编辑对象（页面身份 / 组合组件资产身份） */
export default defineComponent({
  name: 'HeaderBrandSection',
  props: {
    pageId: {
      type: String,
      default: '',
    },
    /** 组合组件内容编辑模式：画布是组件资产，不显示页面身份 */
    compositeEditing: { type: Boolean, default: false },
    compositeName: { type: String, default: '' },
    compositeCode: { type: String, default: '' },
    /** 模板编辑模式：画布是模板 schema，同样不显示页面身份 */
    templateEditing: { type: Boolean, default: false },
    templateName: { type: String, default: '' },
  },
  emits: ['openInspector'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const pageTitle = computed(() => pageStore.pageName || '未命名页面');
    const moduleLabel = computed(() => pageStore.moduleName || pageStore.moduleId || '未归属模块');
    const assetEditing = computed(() => props.compositeEditing || props.templateEditing);
    const title = computed(() => {
      if (props.templateEditing) return props.templateName || '未命名模板';
      if (props.compositeEditing) return props.compositeName || '未命名组件';
      return pageTitle.value;
    });
    const subtitle = computed(() => {
      if (props.templateEditing) return '模板编辑 · 保存写回模板';
      if (props.compositeEditing) return `内容编辑 · ${props.compositeCode || '—'}`;
      return moduleLabel.value;
    });

    return () => (
      <div class={brandClass}>
        <ElTooltip
          content={assetEditing.value ? '结构检查：依赖与组件清单' : '页面体检：结构与依赖检查'}
          placement="bottom"
          show-after={200}
        >
          <button type="button" class={logoClass} aria-label="打开结构检查" onClick={() => emit('openInspector')}>
            <LayoutTemplate size={18} />
          </button>
        </ElTooltip>
        <div class={identityClass}>
          <div class={titleLineClass}>
            <span class={titleClass} title={title.value}>
              {title.value}
            </span>
            {props.compositeEditing ? <span class={demoTagClass}>组合组件</span> : null}
            {props.templateEditing ? <span class={demoTagClass}>页面模板</span> : null}
            {!props.pageId && !assetEditing.value ? <span class={demoTagClass}>演示模式</span> : null}
          </div>
          <span class={moduleLineClass} title={subtitle.value}>
            {subtitle.value}
          </span>
        </div>
      </div>
    );
  },
});
