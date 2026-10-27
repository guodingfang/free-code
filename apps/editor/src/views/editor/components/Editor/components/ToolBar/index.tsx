import { computed, defineComponent, ref } from 'vue';
import {
  Boxes,
  FileCode2,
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
import { useEditorStore } from '@free-code/store';
import SaveCompositeDialog from '../SaveCompositeDialog';
import OpenApiExportDialog from '../OpenApiExportDialog';
import FlowOverviewDialog from './components/FlowOverviewDialog';
import HistoryDropdown from './components/HistoryDropdown';
import WidthControl from './components/WidthControl';
import { useFlowOverview } from './composables/useFlowOverview';
import { useHistoryMenu } from './composables/useHistoryMenu';
import { groupClass, toolbarRootClass, zoomValueClass } from './styles';
import type { HistoryItem } from './types';

export type { HistoryItem } from './types';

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
    const saveCompositeVisible = ref(false);
    const exportVisible = ref(false);
    const editorStore = useEditorStore();
    const flow = useFlowOverview();
    const { historyVisible, handleJump } = useHistoryMenu((index) => props.jumpToHistory?.(index));

    // 「存为组合组件」：选中非 Page/根容器元素时可用（根级选中保存整页无意义）
    const canSaveComposite = computed(() => {
      const selectedElement = editorStore.selectedElement;
      return !!selectedElement && selectedElement.type !== 'Page' && selectedElement.type !== 'PageContainer';
    });

    const handleChange = (value?: number) => {
      props.changePageWidth(value);
    };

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
          <HistoryDropdown
            visible={historyVisible.value}
            items={props.historyList!}
            onJump={handleJump}
            onUpdateVisible={(value: boolean) => (historyVisible.value = value)}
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
          <WidthControl pageWidth={props.pageWidth} onChange={handleChange} />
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
            active={flow.flowVisible.value}
            onClick={flow.openFlowOverview}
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
        {flow.flowVisible.value && (
          <FlowOverviewDialog
            visible={flow.flowVisible.value}
            sourceData={flow.flowSource.value}
            onClose={flow.closeFlow}
            onSave={flow.handleDataMappingSave}
          />
        )}
      </div>
    );
  },
});
