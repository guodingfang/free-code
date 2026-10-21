import { computed, defineComponent } from 'vue';
import { ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { LayoutTemplate } from '@free-code/icons';
import { usePageStore } from '@free-code/store';

const brandClass = css({ display: 'flex', alignItems: 'center', gap: '10px', minWidth: 0 });

const logoClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '34px',
  height: '34px',
  margin: '0 10px',
  padding: 0,
  flexShrink: 0,
  borderRadius: '9px',
  color: 'var(--primary-color)',
  background: 'var(--el-color-primary-light-9)',
  border: '1px solid var(--el-color-primary-light-7)',
  fontFamily: 'inherit',
  cursor: 'pointer',
  transition: 'background-color .15s, border-color .15s',
  '&:hover': {
    background: 'var(--el-color-primary-light-8)',
    borderColor: 'var(--el-color-primary-light-5)',
  },
  '&:active': {
    background: 'var(--el-color-primary-light-7)',
  },
  '&:focus-visible': {
    outline: '2px solid var(--el-color-primary-light-5)',
    outlineOffset: '2px',
  },
});

const identityClass = css({ display: 'flex', flexDirection: 'column', gap: '2px', minWidth: 0 });

const titleLineClass = css({ display: 'flex', alignItems: 'center', gap: '8px', minWidth: 0 });

const titleClass = css({
  maxWidth: '360px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '14px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

const demoTagClass = css({
  flexShrink: 0,
  height: '18px',
  padding: '0 6px',
  borderRadius: '9px',
  fontSize: '11px',
  lineHeight: '18px',
  color: 'var(--foreground-color-secondary)',
  background: 'var(--background-color-emphasis)',
});

const moduleLineClass = css({
  maxWidth: '360px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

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
