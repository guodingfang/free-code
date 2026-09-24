import { computed, defineComponent, defineAsyncComponent, ref } from 'vue';
import { ElInputNumber, ElButton, ElIcon, ElPopover, ElDialog } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import {
  RefreshLeft,
  RefreshRight,
  Clock,
  FullScreen,
  View,
  MagicStick,
  Box,
  Connection,
  Document,
} from '@element-plus/icons-vue';
import { useEditorStore, usePageStore, useDataStore } from '@free-code/store';
import { FlowEditorDialog, extractMappingEntries, diffMappingEntries, applyMappingOps } from '@free-code/flow';
import SaveCompositeDialog from './SaveCompositeDialog';
import OpenApiExportDialog from './OpenApiExportDialog';

const AiChat = defineAsyncComponent(() => import('@free-code/ai').then((module) => module.AiChat));

export interface HistoryItem {
  label: string;
  active: boolean; // 当前所在位置
  future: boolean; // 是否在 future（重做）栈中
}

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
    const aiVisible = ref(false);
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

    return () => {
      const renderHistoryContent = () => (
        <div class={css({ maxHeight: '300px', overflowY: 'auto', minWidth: '180px' })}>
          {props.historyList!.length === 0 ? (
            <div class={css(cs.fs_12, cs.co_Grey2, { padding: '8px 0' })}>暂无操作记录</div>
          ) : (
            props.historyList!.map((item, index) => (
              <div
                key={index}
                class={css(cs.fs_12, cs.flex, cs.ai_c, {
                  padding: '4px 8px',
                  borderRadius: '4px',
                  cursor: item.future ? 'default' : 'pointer',
                  color: item.active ? 'var(--primary-color)' : item.future ? '#999' : 'var(--foreground-color)',
                  fontWeight: item.active ? 'bold' : 'normal',
                  background: item.active ? 'var(--background-color-emphasis)' : 'transparent',
                  '&:hover': {
                    background: item.future ? 'transparent' : 'var(--background-color-emphasis)',
                  },
                })}
                onClick={() => !item.future && !item.active && handleJump(index)}
              >
                <span
                  class={css({
                    display: 'inline-block',
                    width: '6px',
                    height: '6px',
                    borderRadius: '50%',
                    marginRight: '8px',
                    flexShrink: 0,
                    background: item.active ? 'var(--primary-color)' : item.future ? '#ccc' : '#999',
                  })}
                />
                <span>{item.label}</span>
                {item.active && (
                  <span class={css(cs.fs_10, cs.ml_x2)} style={{ color: 'var(--primary-color)' }}>
                    (当前)
                  </span>
                )}
              </div>
            ))
          )}
        </div>
      );

      return (
        <div class={css(cs.h_x8, cs.flex, cs.ai_c, cs.jc_sb, cs.fs_14, cs.co_Grey2)}>
          <div class={css(cs.flex, cs.ai_c, cs.px_x2)}>
            <ElButton disabled={!props.canUndo} onClick={() => props.undo?.()} link size="small">
              <ElIcon size="16">
                <RefreshLeft />
              </ElIcon>
            </ElButton>
            <ElButton disabled={!props.canRedo} onClick={() => props.redo?.()} link size="small">
              <ElIcon size="16">
                <RefreshRight />
              </ElIcon>
            </ElButton>
            <ElPopover
              width="auto"
              visible={historyVisible.value}
              trigger="click"
              placement="bottom-start"
              v-slots={{
                default: renderHistoryContent,
                reference: () => (
                  <ElButton
                    link
                    size="small"
                    onClick={() => {
                      historyVisible.value = !historyVisible.value;
                    }}
                  >
                    <ElIcon size="16">
                      <Clock />
                    </ElIcon>
                  </ElButton>
                ),
              }}
            />
          </div>
          <div class={css(cs.flex, cs.ai_c)}>
            <span class={css(cs.pr_x2)}>画布宽度</span>
            <ElInputNumber
              class={css(cs.w_x16, {
                '.el-input-number__decrease, .el-input-number__increase': {
                  width: '20px',
                  // borderLeft: 'none !important',
                },
                '.el-input__wrapper': {
                  paddingLeft: '0px !important',
                  paddingRight: '20px !important',
                  // background: 'transparent',
                  // boxShadow: 'none !important',
                },
              })}
              size="small"
              modelValue={props.pageWidth}
              controls-position="right"
              onChange={handleChange}
            />
            <ElButton
              class={css(cs.ml_x2)}
              link
              size="small"
              type={editorStore.isPreview ? 'primary' : 'default'}
              onClick={() => editorStore.togglePreview()}
            >
              <ElIcon size="16">
                <View />
              </ElIcon>
            </ElButton>
            <ElButton class={css(cs.ml_x2)} link size="small" onClick={() => props.onToggleFullscreen?.()}>
              <ElIcon size="16">
                <FullScreen />
              </ElIcon>
            </ElButton>
            <ElButton
              class={css(cs.ml_x2)}
              link
              size="small"
              type={flowVisible.value ? 'primary' : 'default'}
              onClick={openFlowOverview}
            >
              <ElIcon size="16">
                <Connection />
              </ElIcon>
              <span style={{ marginLeft: '4px' }}>数据流</span>
            </ElButton>
            <ElButton
              class={css(cs.ml_x2)}
              link
              size="small"
              type={exportVisible.value ? 'primary' : 'default'}
              onClick={() => (exportVisible.value = true)}
            >
              <ElIcon size="16">
                <Document />
              </ElIcon>
              <span style={{ marginLeft: '4px' }}>导出 OpenAPI</span>
            </ElButton>
            <ElButton
              class={css(cs.ml_x2)}
              link
              size="small"
              disabled={!canSaveComposite.value}
              onClick={() => (saveCompositeVisible.value = true)}
            >
              <ElIcon size="16">
                <Box />
              </ElIcon>
              <span style={{ marginLeft: '4px' }}>存为组件</span>
            </ElButton>
            <ElButton
              class={css(cs.ml_x2)}
              link
              size="small"
              type={aiVisible.value ? 'primary' : 'default'}
              onClick={() => (aiVisible.value = true)}
            >
              <ElIcon size="16">
                <MagicStick />
              </ElIcon>
            </ElButton>
          </div>
          <ElDialog v-model={aiVisible.value} title="AI 助手" width="520px" align-center>
            <div class={css({ height: '560px' })}>
              <AiChat />
            </div>
          </ElDialog>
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
    };
  },
});
