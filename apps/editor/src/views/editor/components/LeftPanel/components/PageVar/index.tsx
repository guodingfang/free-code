import { computed, defineComponent, nextTick, ref, watch } from 'vue';
import { ElCheckbox, ElMessage, ElScrollbar } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { usePageStore } from '@free-code/store';
import { RenderIcon } from '@free-code/icons';
import type { PageVariable } from '@free-code/types';
import type { AiStreamDone } from '@free-code/ai/stream';
import VariableDialog from './VariableDialog';
import ImportVariablesDialog from './ImportVariablesDialog';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import {
  collectPageFields,
  buildVariableContext,
  formatVariablePreview,
  parseVariableDraft,
} from '@free-code/ai/drafts';
import type { VariableDraft } from '@free-code/ai/drafts';
import { VARIABLE_SCENE } from '@free-code/ai/scenes';
import { Button, JsonViewer, PanelEmpty, PanelToolbar } from '@free-code/ui';
import DataItemRender from '@/components/DataItemRender';
import DetailCard from '@/components/DetailCard';
import DataPreviewDialog from '@/components/DataPreviewDialog';
import { confirmDelete } from '@/utils/confirm';
import { referenceModuleName } from '@/utils/moduleSource';
import { useMultiSelect } from '@/composables/useMultiSelect';
import { hintTextClass, moduleHeaderClass } from '../../../../styles/editorUi';

const grow = 'flex-1';
const listClass = 'flex flex-col gap-2 pt-2.5 px-3 pb-4';
const opRow = 'flex items-center gap-2 px-3 py-2 border-t border-border-light';

/** 空值统一显示占位，避免详情卡里出现空白行 */
const hasDefaultValue = (value: any) => value !== undefined && value !== null && value !== '';

/** 详情卡高度按 JSON 行数收放：短值不留大片空白，长值在卡内滚动 */
const detailViewerHeight = (value: any): string => {
  let lines = 1;
  try {
    lines = JSON.stringify(value, null, 2).split('\n').length;
  } catch {
    // 循环引用等无法序列化的值按单行处理，交给 JsonViewer 自己兜底
  }
  return `${Math.min(220, Math.max(48, lines * 22 + 16))}px`;
};

/** 原始类型按一行代码展示：JsonViewer 会把字符串当 JSON 再解析，'123' 会变成数字 123 */
const codeLineText = (value: any): string => {
  try {
    return JSON.stringify(value);
  } catch {
    return String(value);
  }
};

/** hover 详情：名称 + 类型胶囊 + 描述 / 来源 + 默认值（对象 / 数组走 JsonViewer 代码树） */
const buildVariableDetail = (variable: PageVariable) => {
  const sourceModule = referenceModuleName(variable.source);
  const defaultValue = variable.defaultValue;
  return (
    <DetailCard
      title={variable.name}
      code={variable.type}
      description={variable.description}
      meta={sourceModule ? `引用自模块 ${sourceModule}` : ''}
    >
      <div class="mb-1 text-[11px] leading-4 text-muted-foreground">默认值</div>
      {!hasDefaultValue(defaultValue) ? (
        <div class="rounded-md border border-border-light bg-muted px-2 py-1.5 font-mono text-[11px] leading-[18px] text-muted-foreground">
          （空）
        </div>
      ) : typeof defaultValue === 'object' ? (
        <div class="overflow-hidden rounded-md border border-border-light">
          <JsonViewer
            value={defaultValue}
            height={detailViewerHeight(defaultValue)}
            expanded
            expandable={false}
            boxed={false}
          />
        </div>
      ) : (
        <div class="max-h-40 overflow-auto rounded-md border border-border-light bg-muted px-2 py-1.5 font-mono text-[11px] leading-[18px] break-all">
          {codeLineText(defaultValue)}
        </div>
      )}
    </DetailCard>
  );
};

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dialogVisible = ref(false);
    const editingVariable = ref<PageVariable | null>(null); // 正在编辑的变量，null 表示新增
    const readonlyVar = ref(false);
    const importVisible = ref(false);
    const previewVisible = ref(false);
    const previewValue = ref<PageVariable | null>(null);
    const previewTitle = ref('变量数据');

    /** 点击变量名：打开 JSON 预览 */
    const openPreview = (variable: PageVariable) => {
      previewValue.value = { ...variable };
      previewTitle.value = `变量 · ${variable.name}`;
      previewVisible.value = true;
    };

    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const openAi = (event: MouseEvent) => {
      aiAnchor.value = event.currentTarget as HTMLElement;
      aiVisible.value = true;
    };
    // 发送时的变量快照：解析时按同一份数据剔除重复
    let sentVariables: PageVariable[] = [];

    const variables = computed(() => pageStore.variables || []);

    const startCreate = () => {
      editingVariable.value = null;
      readonlyVar.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (variable: PageVariable) => {
      editingVariable.value = variable;
      readonlyVar.value = variable.source?.mode === 'reference';
      dialogVisible.value = true;
    };

    const buildContext = () => {
      sentVariables = pageStore.variables || [];
      return buildVariableContext({
        pageName: pageStore.pageName,
        variables: sentVariables,
        fields: collectPageFields(pageStore.elementsMap),
      });
    };
    const parse = (done: AiStreamDone) => parseVariableDraft(done, sentVariables);

    // AI 草稿是多条：逐条开新增弹框预填，保存后才写入（取消即丢弃剩余）
    const draftQueue = ref<PageVariable[]>([]);
    const draftVariable = ref<PageVariable | null>(null);
    const draftVisible = ref(false);
    let draftSaved = false;

    const openNextDraft = () => {
      const next = draftQueue.value.shift();
      draftVariable.value = next ?? null;
      draftVisible.value = Boolean(next);
    };

    const applyDraft = (value: unknown) => {
      const items = (value as VariableDraft | null)?.items || [];
      if (!items.length) {
        ElMessage.info('没有可新增的变量');
        return;
      }
      draftQueue.value = items.map((item) => ({ ...item.variable }));
      openNextDraft();
    };

    watch(draftVisible, (visible) => {
      if (visible) return;
      // 保存后弹框自己会关：接着开下一条；取消则把队列清空
      if (draftSaved) {
        draftSaved = false;
        if (draftQueue.value.length) nextTick(openNextDraft);
        return;
      }
      draftQueue.value = [];
    });

    const {
      multiMode,
      toggleMulti,
      cancelMulti,
      isChecked,
      toggleCheck,
      selectedCount,
      isAllChecked,
      toggleAll,
      checkedIndexes,
    } = useMultiSelect(() => variables.value);

    /** 批量删除勾选变量（带二次确认），删除后退出多选 */
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个变量吗？删除后不可恢复。`);
      if (!ok) return;
      checkedIndexes()
        .map((index) => variables.value[index])
        .forEach((variable) => pageStore.removeVariable(variable.name));
      cancelMulti();
    };

    /** 变量拖拽排序 */
    const handleReorder = (from: number, to: number) => {
      pageStore.reorderVariable(from, to);
    };

    return () => (
      <div class="flex flex-col h-full">
        <PanelToolbar class={moduleHeaderClass}>
          <Button type="primary" size="small" onClick={startCreate}>
            新增
          </Button>
          <Button size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
          </Button>
          <Button size="small" text type="primary" title="AI 生成变量" onClick={openAi}>
            <RenderIcon icon="lucide:sparkles" size={13} />
          </Button>
          <div class={grow} />
          {variables.value.length ? (
            multiMode.value ? (
              <>
                <ElCheckbox
                  modelValue={isAllChecked()}
                  indeterminate={selectedCount() > 0 && !isAllChecked()}
                  onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
                >
                  全选
                </ElCheckbox>
              </>
            ) : (
              <>
                <Button size="small" text type="primary" onClick={toggleMulti}>
                  多选
                </Button>
              </>
            )
          ) : null}
        </PanelToolbar>

        <ElScrollbar class="flex-1 min-h-0">
          {variables.value.length === 0 ? (
            <PanelEmpty
              icon="lucide:variable"
              title="暂无页面变量"
              hint="点击「新增」创建；事件参数里可用 {{ vars.xxx }} 引用"
            />
          ) : (
            <div class={listClass}>
              {variables.value.map((variable, index) => (
                <DataItemRender
                  key={variable.name}
                  sortType="PAGE_VAR"
                  index={index}
                  draggable={!multiMode.value}
                  onReorder={handleReorder}
                  name={variable.name}
                  tag={variable.type}
                  description={variable.description}
                  isReference={variable.source?.mode === 'reference'}
                  hoverDetail={() => buildVariableDetail(variable)}
                  multiMode={multiMode.value}
                  checked={isChecked(index)}
                  onToggleCheck={() => toggleCheck(index)}
                  onEdit={() => startEdit(variable)}
                  onNameClick={(event) => {
                    event.stopPropagation();
                    openPreview(variable);
                  }}
                />
              ))}
            </div>
          )}
        </ElScrollbar>

        {multiMode.value ? (
          <div class={opRow}>
            <span class={hintTextClass}>已选 {selectedCount()}</span>
            <div class={grow} />
            <Button size="small" type="danger" disabled={selectedCount() === 0} onClick={removeSelected}>
              删除选中
            </Button>
            <Button size="small" onClick={cancelMulti}>
              取消
            </Button>
          </div>
        ) : null}

        <VariableDialog v-model={dialogVisible.value} data={editingVariable.value} readonly={readonlyVar.value} />
        <VariableDialog
          v-model={draftVisible.value}
          data={null}
          draft={draftVariable.value}
          onSaved={() => (draftSaved = true)}
        />
        <ImportVariablesDialog v-model={importVisible.value} />
        <DataPreviewDialog v-model={previewVisible.value} title={previewTitle.value} value={previewValue.value} />
        <AiInlineAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          title="AI 生成页面变量"
          description="描述需要的查询条件或状态，AI 会结合页面已绑定的字段生成变量；确认后逐条打开新增弹框，检查无误再保存。"
          hint="应用会打开新增弹框并预填草稿，保存后才真正新增；已存在的变量不会覆盖。"
          applyLabel="添加变量"
          sceneRule={VARIABLE_SCENE}
          buildContext={buildContext}
          parse={parse}
          formatPreview={formatVariablePreview}
          examples={['为设备列表补充查询条件和分页变量', '增加 loading 状态和当前选中行变量']}
          promptPlaceholder="描述需要哪些变量，如「列表页需要关键字、状态筛选和分页参数」"
          onApply={applyDraft}
        />
      </div>
    );
  },
});
