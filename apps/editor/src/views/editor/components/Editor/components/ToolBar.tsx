import { computed, defineAsyncComponent, defineComponent, ref } from 'vue';
import { ElInputNumber, ElPopover } from 'element-plus';
import {
  Boxes,
  FileCode2,
  History,
  Maximize2,
  Minimize2,
  Minus,
  Monitor,
  Plus,
  Redo2,
  Scaling,
  Undo2,
  Workflow,
} from '@free-code/icons';
import { IconButton, PanelDivider, ToolButton } from '@free-code/ui';
import { useEditorStore, usePageStore, useDataStore } from '@free-code/store';
// 只取纯函数（写回算法），不要从包桶入口取：桶里带着 FlowEditorDialog → @vue-flow/* + monaco，
// 静态引用会把 20MB+ 的编辑器拽进首屏。
import { extractMappingEntries, diffMappingEntries, applyMappingOps } from '@free-code/flow/utils/mappingWriteback';
import { cn } from '@/utils/cn';
import SaveCompositeDialog from './SaveCompositeDialog';
import OpenApiExportDialog from './OpenApiExportDialog';

/** 流程编辑器（vue-flow + monaco）首屏用不到，点开按钮时才下载 */
const FlowEditorDialog = defineAsyncComponent(() =>
  import('@free-code/flow').then((module) => module.FlowEditorDialog),
);

export interface HistoryItem {
  label: string;
  active: boolean; // 当前所在位置
  future: boolean; // 是否在 future（重做）栈中
}

const toolbarRootClass =
  'flex items-center justify-between gap-3 shrink-0 h-10 px-2.5 border-b border-border-light bg-background overflow-x-auto [&::-webkit-scrollbar]:hidden';

const groupClass = 'flex items-center gap-0.5 shrink-0';

const widthLabelClass = 'shrink-0 pl-1.5 text-[12px] leading-4 text-foreground-secondary';

/** 缩放百分比：点击复位 100%，所以做成按钮而不是纯文本 */
const zoomValueClass =
  'shrink-0 min-w-12 h-7 px-1.5 border-0 rounded-md bg-transparent font-[inherit] text-[12px] leading-4 tabular-nums text-foreground cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';

/**
 * 画布宽度输入框的 Element Plus 内部节点覆盖，规则在 style/element-plus-skin.css。
 * 外层尺寸与间距用 Tailwind（见使用处），两层不碰同一属性。
 */
const widthInputClass = 'editor-width-input';

const historyListClass = 'flex flex-col gap-px max-h-72 overflow-y-auto';

const historyEmptyClass = 'py-2.5 px-2 text-[12px] leading-4 text-foreground-secondary text-center';

const historyItemClass =
  'flex items-center gap-2 w-full min-h-7 px-2 py-1 border-none rounded-md bg-transparent font-[inherit] text-[12px] leading-4 text-foreground text-left cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--el-color-primary-light-5)] disabled:bg-transparent disabled:text-foreground-disabled disabled:cursor-default';

const historyItemActiveClass =
  'bg-[color-mix(in_srgb,var(--primary-color)_12%,transparent)] text-primary font-semibold hover:bg-[color-mix(in_srgb,var(--primary-color)_16%,transparent)]';

const historyDotClass = 'shrink-0 w-1.5 h-1.5 rounded-full bg-border-strong';

const historyDotActiveClass = 'bg-primary';

const historyLabelClass = 'flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap';

const historyCurrentClass = 'shrink-0 text-[11px] text-primary';

export default defineComponent({
  props: {
    pageWidth: {
      type: Number,
      default: 0,
    },
    changePageWidth: {
      type: Function,
      default: null,
    },
    undo: {
      type: Function,
      default: null,
    },
    redo: {
      type: Function,
      default: null,
    },
    canUndo: {
      type: Boolean,
      default: false,
    },
    canRedo: {
      type: Boolean,
      default: false,
    },
    historyList: {
      type: Array as () => HistoryItem[],
      default: () => [],
    },
    jumpToHistory: {
      type: Function,
      default: null,
    },
    /** 画布缩放比例（1 = 100%） */
    zoom: {
      type: Number,
      default: 1,
    },
    canZoomIn: {
      type: Boolean,
      default: true,
    },
    canZoomOut: {
      type: Boolean,
      default: true,
    },
    onZoomIn: {
      type: Function,
      default: null,
    },
    onZoomOut: {
      type: Function,
      default: null,
    },
    onResetZoom: {
      type: Function,
      default: null,
    },
    onFitWidth: {
      type: Function,
      default: null,
    },
    isFullscreen: {
      type: Boolean,
      default: false,
    },
    onToggleFullscreen: {
      type: Function,
      default: null,
    },
  },
  setup(props) {
    const historyVisible = ref(false);
    const saveCompositeVisible = ref(false);
    const flowVisible = ref(false);
    const exportVisible = ref(false);
    const flowSource = ref<any>(null);
    const editorStore = useEditorStore();

    /** 整页数据流总览：打开瞬间把 page/data store 深拷贝成快照，避免全景图随编辑实时抖动 */
    const openFlowOverview = () => {
      const pageStore = usePageStore();
      const dataStore = useDataStore();
      const clone = (value: any) => (value == null ? undefined : JSON.parse(JSON.stringify(value)));
      flowSource.value = {
        elements: clone(pageStore.elements),
        elementsMap: clone(pageStore.elementsMap),
        apis: clone(pageStore.apis),
        dicts: clone(pageStore.dicts),
        variables: clone(pageStore.variables),
        apiStates: clone(dataStore.states),
      };
      flowVisible.value = true;
    };

    // 「存为组合组件」：选中非 Page/根容器元素时可用（根级选中保存整页无意义）
    const canSaveComposite = computed(() => {
      const selectedElement = editorStore.selectedElement;
      return !!selectedElement && selectedElement.type !== 'Page' && selectedElement.type !== 'PageContainer';
    });

    /**
     * 字段级数据映射保存：打开/重生成时的映射基线（payload.baseline）与当前编辑结果 diff，
     * 只把真实改动（改字段 / 解绑清空）写回 pageStore.elementsMap 的 config.props 槽位字面量，
     * 再翻转脏标记让顶栏保存可用。无改动则不落库、不脏化。
     */
    const handleDataMappingSave = (payload: { mode: string; nodes: any[]; edges: any[]; baseline: any[] }) => {
      const pageStore = usePageStore();
      const current = extractMappingEntries(payload.edges || []);
      const mappingOperations = diffMappingEntries(payload.baseline || [], current);
      if (mappingOperations.length) {
        applyMappingOps(pageStore.elementsMap as Record<string, any>, mappingOperations);
        editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
      }
      flowVisible.value = false;
    };

    const handleChange = (value?: number) => {
      props.changePageWidth(value);
    };

    const handleJump = (index: number) => {
      props.jumpToHistory?.(index);
      historyVisible.value = false;
    };

    const renderHistoryContent = () => (
      <div class={historyListClass}>
        {props.historyList!.length === 0 ? (
          <div class={historyEmptyClass}>暂无操作记录</div>
        ) : (
          props.historyList!.map((item, index) => (
            <button
              type="button"
              key={index}
              class={cn(historyItemClass, item.active && historyItemActiveClass)}
              disabled={item.future || item.active}
              title={item.label}
              onClick={() => handleJump(index)}
            >
              <span class={cn(historyDotClass, item.active && historyDotActiveClass)} />
              <span class={historyLabelClass}>{item.label}</span>
              {item.active ? <span class={historyCurrentClass}>当前</span> : null}
            </button>
          ))
        )}
      </div>
    );

    return () => (
      <div class={toolbarRootClass}>
        <div class={groupClass}>
          <IconButton tip="撤销（Ctrl+Z）" placement="bottom" disabled={!props.canUndo} onClick={() => props.undo?.()}>
            <Undo2 size={16} />
          </IconButton>
          <IconButton
            tip="重做（Ctrl+Shift+Z）"
            placement="bottom"
            disabled={!props.canRedo}
            onClick={() => props.redo?.()}
          >
            <Redo2 size={16} />
          </IconButton>
          <PanelDivider />
          <ElPopover
            width={248}
            trigger="click"
            placement="bottom-start"
            showArrow={false}
            offset={8}
            popperStyle={{ padding: '6px', borderRadius: '10px' }}
            visible={historyVisible.value}
            onUpdate:visible={(value: boolean) => (historyVisible.value = value)}
            v-slots={{
              default: renderHistoryContent,
              reference: () => (
                <IconButton label="操作历史">
                  <History size={16} />
                </IconButton>
              ),
            }}
          />
          <PanelDivider />
          <IconButton
            tip="缩小画布"
            placement="bottom"
            disabled={!props.canZoomOut}
            onClick={() => props.onZoomOut?.()}
          >
            <Minus size={15} />
          </IconButton>
          <button
            type="button"
            class={zoomValueClass}
            title="重置为 100%（Ctrl+0）"
            onClick={() => props.onResetZoom?.()}
          >
            {Math.round(props.zoom * 100)}%
          </button>
          <IconButton tip="放大画布" placement="bottom" disabled={!props.canZoomIn} onClick={() => props.onZoomIn?.()}>
            <Plus size={15} />
          </IconButton>
          <IconButton tip="适应宽度" placement="bottom" onClick={() => props.onFitWidth?.()}>
            <Scaling size={15} />
          </IconButton>
        </div>

        <div class={groupClass}>
          <span class={widthLabelClass}>画布宽度</span>
          <ElInputNumber
            class={cn('w-19.5! ml-1.5', widthInputClass)}
            size="small"
            modelValue={props.pageWidth}
            controls-position="right"
            min={320}
            max={1920}
            step={20}
            onChange={handleChange}
          />
          <PanelDivider />
          <IconButton
            tip={props.isFullscreen ? '退出全屏' : '全屏编辑'}
            placement="bottom"
            onClick={() => props.onToggleFullscreen?.()}
          >
            {props.isFullscreen ? <Minimize2 size={16} /> : <Maximize2 size={16} />}
          </IconButton>
          <ToolButton
            label="预览"
            tip="预览模式：隐藏选中框与编辑辅助"
            placement="bottom"
            active={editorStore.isPreview}
            onClick={() => editorStore.togglePreview()}
          >
            <Monitor size={16} />
          </ToolButton>
          <ToolButton
            label="数据流"
            tip="数据流总览：查看页面元素、接口与数据的映射关系"
            placement="bottom"
            active={flowVisible.value}
            onClick={openFlowOverview}
          >
            <Workflow size={16} />
          </ToolButton>
          <ToolButton
            label="OpenAPI"
            tip="导出当前页面的 OpenAPI 描述"
            placement="bottom"
            active={exportVisible.value}
            onClick={() => (exportVisible.value = true)}
          >
            <FileCode2 size={16} />
          </ToolButton>
          <ToolButton
            label="存为组件"
            tip="把选中的组件保存为可复用的组合组件"
            placement="bottom"
            disabled={!canSaveComposite.value}
            onClick={() => (saveCompositeVisible.value = true)}
          >
            <Boxes size={16} />
          </ToolButton>
        </div>

        <SaveCompositeDialog v-model={saveCompositeVisible.value} selected={editorStore.selectedElement} />
        <OpenApiExportDialog
          modelValue={exportVisible.value}
          onUpdate:modelValue={(value: boolean) => {
            exportVisible.value = value;
          }}
        />
        {flowVisible.value && (
          <FlowEditorDialog
            modelValue={flowVisible.value}
            onUpdate:modelValue={(value: boolean) => {
              flowVisible.value = value;
            }}
            mode="data-mapping"
            flowId="page-data-mapping"
            sourceData={flowSource.value}
            onSave={handleDataMappingSave}
          />
        )}
      </div>
    );
  },
});
