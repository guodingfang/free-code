import { computed, defineComponent, ref } from 'vue';
import { ElInputNumber, ElPopover } from 'element-plus';
import { css } from '@emotion/css';
import { Boxes, FileCode2, History, Maximize2, Minimize2, Monitor, Redo2, Undo2, Workflow } from '@free-code/icons';
import { IconButton, PanelDivider, ToolButton } from '@free-code/ui';
import { useEditorStore, usePageStore, useDataStore } from '@free-code/store';
import { FlowEditorDialog, extractMappingEntries, diffMappingEntries, applyMappingOps } from '@free-code/flow';
import SaveCompositeDialog from './SaveCompositeDialog';
import OpenApiExportDialog from './OpenApiExportDialog';

export interface HistoryItem {
  label: string;
  active: boolean; // 当前所在位置
  future: boolean; // 是否在 future（重做）栈中
}

const toolbarRootClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'space-between',
  gap: '12px',
  flexShrink: 0,
  height: '40px',
  padding: '0 10px',
  borderBottom: '1px solid var(--border-color-light)',
  background: 'var(--background-color)',
  overflowX: 'auto',
  '&::-webkit-scrollbar': { display: 'none' },
});

const groupClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '2px',
  flexShrink: 0,
});

const widthLabelClass = css({
  flexShrink: 0,
  paddingLeft: '6px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
});

const widthInputClass = css({
  width: '78px',
  marginLeft: '6px',
  '.el-input-number__decrease, .el-input-number__increase': {
    width: '18px',
  },
  '.el-input__wrapper': {
    paddingLeft: '4px',
    paddingRight: '18px',
  },
});

const historyListClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '1px',
  maxHeight: '288px',
  overflowY: 'auto',
});

const historyEmptyClass = css({
  padding: '10px 8px',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color-secondary)',
  textAlign: 'center',
});

const historyItemClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  width: '100%',
  minHeight: '28px',
  padding: '4px 8px',
  border: 'none',
  borderRadius: '6px',
  background: 'transparent',
  fontFamily: 'inherit',
  fontSize: '12px',
  lineHeight: '16px',
  color: 'var(--foreground-color)',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'background-color .15s, color .15s',
  '&:hover': { background: 'var(--background-color-hover)' },
  '&:focus-visible': {
    outline: '2px solid var(--el-color-primary-light-5)',
    outlineOffset: '1px',
  },
  '&:disabled': {
    background: 'transparent',
    color: 'var(--foreground-color-disabled)',
    cursor: 'default',
  },
});

const historyItemActiveClass = css({
  background: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  color: 'var(--primary-color)',
  fontWeight: 600,
  '&:hover': { background: 'color-mix(in srgb, var(--primary-color) 16%, transparent)' },
});

const historyDotClass = css({
  flexShrink: 0,
  width: '6px',
  height: '6px',
  borderRadius: '50%',
  background: 'var(--border-color-strong)',
});

const historyDotActiveClass = css({
  background: 'var(--primary-color)',
});

const historyLabelClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const historyCurrentClass = css({
  flexShrink: 0,
  fontSize: '11px',
  color: 'var(--primary-color)',
});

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
              class={[historyItemClass, item.active ? historyItemActiveClass : ''].join(' ')}
              disabled={item.future || item.active}
              title={item.label}
              onClick={() => handleJump(index)}
            >
              <span class={[historyDotClass, item.active ? historyDotActiveClass : ''].join(' ')} />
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
        </div>

        <div class={groupClass}>
          <span class={widthLabelClass}>画布宽度</span>
          <ElInputNumber
            class={widthInputClass}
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
      </div>
    );
  },
});
