import { defineComponent, PropType } from 'vue';
import { ElTooltip } from 'element-plus';
import { FileText, PanelRightClose, RenderIcon, X } from '@free-code/icons';
import { useEditorStore, usePageStore } from '@free-code/store';
import { getComponentMeta } from '@/config/componentMeta';

const headerClass = 'flex items-center gap-2.5 shrink-0 px-4 py-2.5 border-b border-border-light bg-background';

const iconClass =
  'inline-flex items-center justify-center shrink-0 w-7 h-7 rounded-lg bg-[color-mix(in_srgb,var(--primary-color)_12%,transparent)] text-primary';

const nameClass =
  'min-w-0 overflow-hidden text-[13px] font-semibold leading-[18px] text-foreground-emphasis text-ellipsis whitespace-nowrap';

const metaClass =
  'min-w-0 overflow-hidden text-[11px] leading-[15px] text-foreground-secondary text-ellipsis whitespace-nowrap';

const typeChipClass =
  'shrink-0 max-w-[96px] h-5 px-2 overflow-hidden rounded-full bg-background-subtle font-mono text-[11px] leading-5 text-foreground-secondary text-ellipsis whitespace-nowrap';

const closeClass =
  'inline-flex items-center justify-center shrink-0 w-6 h-6 p-0 border-0 rounded-md bg-transparent text-foreground-secondary cursor-pointer transition-colors duration-150 hover:bg-background-hover hover:text-foreground-emphasis focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';

/**
 * 右栏身份栏：选中组件或页面 + 类型 + 取消选中；三个页签共用。
 */
export default defineComponent({
  name: 'PanelHeader',
  props: {
    /** 传入时在身份栏右侧多一个「收起面板」按钮（全屏悬浮坞用） */
    onClose: { type: Function as PropType<() => void>, default: null },
  },
  setup(props) {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();

    const clearSelection = () => editorStore.setSelectedElement(null);

    return () => {
      const selected = editorStore.selectedElement;
      const entry = editorStore.selectElementMap;
      const meta = getComponentMeta(selected?.type);
      const isPage = !selected;
      const overlay =
        selected?.type === 'Overlay' ? (pageStore.overlays.find((item) => item.id === selected.id) ?? null) : null;

      const name = overlay
        ? overlay.name
        : isPage
          ? `页面 · ${pageStore.pageName || '未命名页面'}`
          : entry?.name || meta?.name || selected.type;
      const typeCode = overlay ? (overlay.kind === 'drawer' ? 'Drawer' : 'Modal') : isPage ? 'Page' : selected.type;
      const subtitle = overlay
        ? `${overlay.kind === 'drawer' ? '抽屉层' : '弹框层'} · zIndex ${overlay.zIndex}`
        : isPage
          ? '页面级配置（未选中组件）'
          : `${meta?.categoryTitle || '组件'} · ${meta?.name || selected.type}`;
      const icon = overlay
        ? overlay.kind === 'drawer'
          ? 'lucide:panel-right-open'
          : 'lucide:app-window'
        : isPage
          ? FileText
          : meta?.icon || 'lucide:box';
      const titleAttribute = overlay
        ? `层 ID：${overlay.id}`
        : isPage
          ? `页面 ID：${pageStore.pageId || '—'}`
          : `组件 ID：${selected.id}`;

      return (
        <div class={headerClass} title={titleAttribute}>
          <span class={iconClass}>
            <RenderIcon icon={icon} size={15} />
          </span>
          <div class="flex flex-col gap-0.5 min-w-0 flex-1">
            <span class={nameClass} title={name}>
              {name}
            </span>
            <span class={metaClass} title={subtitle}>
              {subtitle}
            </span>
          </div>
          <span class={typeChipClass} title={typeCode}>
            {typeCode}
          </span>
          {overlay || !selected ? null : (
            <ElTooltip content="取消选中" placement="bottom" showAfter={200}>
              <button type="button" class={closeClass} aria-label="取消选中" onClick={clearSelection}>
                <X size={13} strokeWidth={2} />
              </button>
            </ElTooltip>
          )}
          {/* 全屏悬浮坞：面板打开后悬浮球收起，收起入口留在这里 */}
          {props.onClose ? (
            <ElTooltip content="收起面板" placement="bottom" showAfter={200}>
              <button type="button" class={closeClass} aria-label="收起面板" onClick={() => props.onClose?.()}>
                <PanelRightClose size={14} strokeWidth={2} />
              </button>
            </ElTooltip>
          ) : null}
        </div>
      );
    };
  },
});
