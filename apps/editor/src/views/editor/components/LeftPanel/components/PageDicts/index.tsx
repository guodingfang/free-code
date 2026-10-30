import { computed, defineComponent, nextTick, ref, watch } from 'vue';
import { ElCheckbox, ElMessage, ElScrollbar } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { usePageStore, useDictStore } from '@free-code/store';
import { RenderIcon } from '@free-code/icons';
import type { PageDictRef } from '@free-code/types';
import type { AiStreamDone } from '@free-code/ai/stream';
import DataItemRender from '@/components/DataItemRender';
import DetailCard from '@/components/DetailCard';
import DataPreviewDialog from '@/components/DataPreviewDialog';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { collectPageFields, buildDictContext, formatDictPreview, parseDictDraft } from '@free-code/ai/drafts';
import type { DictDraft } from '@free-code/ai/drafts';
import { DICT_SCENE } from '@free-code/ai/scenes';
import { Button, PanelEmpty, PanelToolbar } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { referenceModuleName } from '@/utils/moduleSource';
import { useMultiSelect } from '@/composables/useMultiSelect';
import DictDialog from './DictDialog';
import ImportDictsDialog from './ImportDictsDialog';
import { hintTextClass, moduleHeaderClass } from '../../../../styles/editorUi';

const grow = 'flex-1';
const listClass = 'flex flex-col gap-2 pt-2.5 px-3 pb-4';
const opRow = 'flex items-center gap-2 px-3 py-2 border-t border-border-light';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dictStore = useDictStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingDict = ref<PageDictRef | null>(null);
    const readonlyDict = ref(false);
    const previewVisible = ref(false);
    const previewValue = ref<any>(null);

    const dicts = computed(() => pageStore.dicts || []);

    const startCreate = () => {
      editingDict.value = null;
      readonlyDict.value = false;
      dialogVisible.value = true;
    };

    const startEdit = (dict: PageDictRef) => {
      editingDict.value = dict;
      readonlyDict.value = dict.source?.mode === 'reference';
      dialogVisible.value = true;
    };

    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const openAi = (event: MouseEvent) => {
      aiAnchor.value = event.currentTarget as HTMLElement;
      aiVisible.value = true;
    };
    // 发送时的字典快照：解析时按同一份数据剔除重复编码
    let sentDicts: PageDictRef[] = [];

    const buildContext = () => {
      sentDicts = pageStore.dicts || [];
      return buildDictContext({
        pageName: pageStore.pageName,
        dicts: sentDicts,
        fields: collectPageFields(pageStore.elementsMap),
      });
    };
    const parse = (done: AiStreamDone) => parseDictDraft(done, sentDicts);

    // AI 草稿是多条：逐条开新增弹框预填，保存后才写入（取消即丢弃剩余）
    const draftQueue = ref<PageDictRef[]>([]);
    const draftDict = ref<PageDictRef | null>(null);
    const draftVisible = ref(false);
    let draftSaved = false;

    const openNextDraft = () => {
      const next = draftQueue.value.shift();
      draftDict.value = next ?? null;
      draftVisible.value = Boolean(next);
    };

    const applyDraft = (value: unknown) => {
      const items = (value as DictDraft | null)?.items || [];
      if (!items.length) {
        ElMessage.info('没有可新增的字典');
        return;
      }
      draftQueue.value = items.map((item) => ({ ...item.dict }));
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

    /** 点击字典名称：打开 JSON 预览（本地 / 快照字典自带条目，纯引用字典按来源模块现拉） */
    let previewToken = 0;
    const openPreview = async (dict: PageDictRef) => {
      const token = ++previewToken;
      previewValue.value = { ...dict };
      previewVisible.value = true;
      if (dict.items !== undefined) return;
      // 不能用 ensureLoaded：/dicts/list 没有 dictType 过滤，按 type 单查会拿到别的字典。
      // resolveReferences 会按 source.moduleId 拉取并精确匹配 dictType。
      await dictStore.resolveReferences([dict]);
      // 等待期间已经切到别的字典就丢弃这次结果
      if (token !== previewToken) return;
      previewValue.value = { ...dict, items: dictStore.dicts[dict.dictType]?.items || [] };
    };

    const previewTitle = computed(() => {
      const dictTypeName = previewValue.value?.dictTypeName;
      return dictTypeName ? `字典 · ${dictTypeName}` : '字典数据';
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
    } = useMultiSelect(() => dicts.value);
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个字典吗？删除后不可恢复。`);
      if (!ok) return;
      checkedIndexes()
        .map((index) => dicts.value[index])
        .forEach((dict) => pageStore.removeDict(dict.dictType));
      cancelMulti();
    };

    const handleReorder = (from: number, to: number) => pageStore.reorderDict(from, to);

    /**
     * hover 详情：本地 / 快照取页面数据，引用字典读运行时缓存（按来源模块拉取）。
     * 条目多时在卡片内滚动，不把页面撑开。
     */
    const buildDictDetail = (dict: PageDictRef) => {
      const dictState = dict.items === undefined ? dictStore.dicts[dict.dictType] : undefined;
      const items = dict.items ?? dictState?.items ?? [];
      const sourceModule = referenceModuleName(dict.source);
      const countText = items.length
        ? `共 ${items.length} 项`
        : dictState?.loading
          ? '正在按模块拉取条目…'
          : '暂无条目';
      return (
        <DetailCard
          title={dict.dictTypeName}
          code={dict.dictType}
          description={dict.description}
          meta={sourceModule ? `${countText} · 引用自模块 ${sourceModule}` : countText}
        >
          {items.length ? (
            <div class="max-h-56 divide-y divide-border-light overflow-y-auto rounded-md border border-border-light">
              {items.map((item) => (
                <div
                  key={item.code}
                  class="flex items-center justify-between gap-3 px-2 py-[5px] transition-colors hover:bg-muted"
                >
                  <span class="min-w-0 truncate text-foreground">{item.label}</span>
                  <span class="shrink-0 rounded bg-muted px-1 font-mono text-[11px] text-muted-foreground">
                    {item.code}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <div class="rounded-md border border-dashed border-border-light px-2 py-3 text-center text-[11px] text-muted-foreground">
              {dictState?.loading ? '正在按模块拉取条目…' : '暂无条目'}
            </div>
          )}
        </DetailCard>
      );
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
          <Button size="small" text type="primary" title="AI 生成字典" onClick={openAi}>
            <RenderIcon icon="lucide:sparkles" size={13} />
          </Button>
          <div class={grow} />
          {dicts.value.length ? (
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
          {dicts.value.length === 0 ? (
            <PanelEmpty
              icon="lucide:book-open"
              title="暂无页面字典"
              hint="点击「新增」创建；字典可用于 Select 等组件的选项"
            />
          ) : (
            <div class={listClass}>
              {dicts.value.map((dict, index) => (
                <DataItemRender
                  key={dict.dictType}
                  sortType="PAGE_DICT"
                  index={index}
                  draggable={!multiMode.value}
                  onReorder={handleReorder}
                  name={dict.dictTypeName}
                  tag={dict.dictType}
                  description={dict.description}
                  isReference={dict.source?.mode === 'reference'}
                  hoverDetail={() => buildDictDetail(dict)}
                  extraTags={
                    dict.items !== undefined ? [{ label: `${dict.items.length} 项`, title: '页面本地字典条目' }] : []
                  }
                  multiMode={multiMode.value}
                  checked={isChecked(index)}
                  onToggleCheck={() => toggleCheck(index)}
                  onEdit={() => startEdit(dict)}
                  onNameClick={(event) => {
                    event.stopPropagation();
                    openPreview(dict);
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

        <DictDialog v-model={dialogVisible.value} data={editingDict.value} readonly={readonlyDict.value} />
        <DictDialog
          v-model={draftVisible.value}
          data={null}
          draft={draftDict.value}
          onSaved={() => (draftSaved = true)}
        />
        <ImportDictsDialog v-model={importVisible.value} />
        <DataPreviewDialog v-model={previewVisible.value} title={previewTitle.value} value={previewValue.value} />
        <AiInlineAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          title="AI 生成页面字典"
          description="描述枚举含义与可选值，AI 会生成字典编码、名称与条目；确认后逐条打开新增弹框，检查无误再保存。"
          hint="应用会打开新增弹框并预填草稿，保存后才真正新增；编码已存在时不会覆盖。"
          applyLabel="添加字典"
          sceneRule={DICT_SCENE}
          buildContext={buildContext}
          parse={parse}
          formatPreview={formatDictPreview}
          examples={['设备状态：在线、离线、故障', '工单优先级：低、中、高、紧急']}
          promptPlaceholder="描述字典用途和可选值，如「设备类型：水表、电表、气表」"
          onApply={applyDraft}
        />
      </div>
    );
  },
});
