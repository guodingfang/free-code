import { computed, defineComponent, ref } from 'vue';
import { ElCheckbox, ElScrollbar } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { useDataStore, usePageStore } from '@free-code/store';
import type { ApiDefinition } from '@free-code/types';
import { RenderIcon } from '@free-code/icons';
import { createId } from '@free-code/utils';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildApiDraftContext, parseApiDraft } from '@free-code/ai/drafts';
import type { ApiDraft } from '@free-code/ai/drafts';
import { API_DRAFT_SCENE } from '@free-code/ai/scenes';
import { apiArgDefaultMode, hasApiArgs, rowsToApiArgs } from '@/components/ApiArgsEditor';
import ApiDialog from './ApiDialog';
import ImportDataSourceDialog from './ImportDataSourceDialog';
import { countInterceptorRules, countRules } from './utils';
import DataItemRender from '@/components/DataItemRender';
import type { DataItemBadge } from '@/components/DataItemRender';
import DataPreviewDialog from '@/components/DataPreviewDialog';
import { Button, PanelEmpty, PanelToolbar } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { useMultiSelect } from '@/composables/useMultiSelect';
import { hintTextClass, moduleHeaderClass } from '../../../../styles/editorUi';

const grow = 'flex-1';
const listClass = 'flex flex-col gap-2 pt-2.5 px-3 pb-4';
const opRow = 'flex items-center gap-2 px-3 py-2 border-t border-border-light';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dataStore = useDataStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingApi = ref<ApiDefinition | null>(null);
    const readonlyApi = ref(false);
    /** 打开弹窗时默认激活的 Tab（列表徽标点击 → 直接落到「拦截器」Tab） */
    const initialTab = ref('request');
    const previewVisible = ref(false);
    const previewValue = ref<ApiDefinition | null>(null);
    const previewTitle = ref('数据源数据');

    const openPreview = (api: ApiDefinition) => {
      previewValue.value = { ...api };
      previewTitle.value = `数据源 · ${api.name}`;
      previewVisible.value = true;
    };

    const apis = computed(() => pageStore.apis || {});
    const list = computed(() => Object.values(apis.value));

    // AI 生成数据源：粘贴 cURL / 接口文档即可生成一条新的 api 数据源
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);
    const openAi = (event: MouseEvent) => {
      aiAnchor.value = event.currentTarget as HTMLElement;
      aiVisible.value = true;
    };

    const buildContext = () =>
      buildApiDraftContext({
        variables: (pageStore.variables || []).map((variable) => ({
          name: variable.name,
          type: variable.type,
          description: variable.description,
        })),
      });

    /** 重名时追加序号，避免列表里出现两条同名数据源 */
    const uniqueApiName = (name: string) => {
      const used = new Set(list.value.map((api) => api.name));
      if (!used.has(name)) return name;
      let index = 2;
      while (used.has(`${name} ${index}`)) index += 1;
      return `${name} ${index}`;
    };

    /** 草稿 → 数据源定义（默认页面加载时自动请求），交给新增弹框预填，保存后才落库 */
    const draftToDefinition = (draft: ApiDraft): ApiDefinition => {
      const id = createId('api', 6);
      const method = draft.method || 'GET';
      const definition: ApiDefinition = {
        id,
        name: uniqueApiName(draft.name || 'AI 生成接口'),
        sourceType: 'api',
        autoLoad: true,
        method,
        url: draft.url || '',
        result: {
          code: draft.result?.code || 'code',
          codeValue: draft.result?.codeValue ?? 0,
          data: draft.result?.data || 'data',
          msg: draft.result?.msg || 'msg',
        },
      };
      if (draft.description) definition.description = draft.description;
      const requestArgs = rowsToApiArgs(draft.requestArgs || [], apiArgDefaultMode(method));
      if (hasApiArgs(requestArgs)) definition.requestArgs = requestArgs;
      if (draft.contract) definition.contract = draft.contract;
      return definition;
    };

    // AI 草稿弹框：与「新增」共用 ApiDialog，data 为 null + draft 预填
    const draftApi = ref<ApiDefinition | null>(null);
    const draftVisible = ref(false);

    const applyDraft = (value: unknown) => {
      const draft = value as ApiDraft | null;
      if (!draft) return;
      draftApi.value = draftToDefinition(draft);
      draftVisible.value = true;
    };

    const startCreate = () => {
      editingApi.value = null;
      readonlyApi.value = false;
      initialTab.value = 'request';
      dialogVisible.value = true;
    };

    const startEdit = (api: ApiDefinition) => {
      editingApi.value = api;
      readonlyApi.value = api.source?.mode === 'reference';
      initialTab.value = 'request';
      dialogVisible.value = true;
    };

    const openApiTab = (api: ApiDefinition, tab: string) => {
      editingApi.value = api;
      readonlyApi.value = api.source?.mode === 'reference';
      initialTab.value = tab;
      dialogVisible.value = true;
    };

    /**
     * 接口列表行徽标：
     * - 变量目标 → 出参 Tab；拦截器生效链（模块 L1 / 页面 L2 / 本接口 L3 / 页面追加）任一启用即显示 → 拦截器 Tab。
     * - L1 归属：reference 用自己的 source.moduleId，自建接口用页面归属模块。
     */
    const badgesOf = (api: ApiDefinition): DataItemBadge[] => {
      const badges: DataItemBadge[] = [];
      // 存量单变量写法（writeToVariable + variableName）与新的字段级映射统一展示
      const writeTargets = (
        api.variableWrites?.length
          ? api.variableWrites
          : api.writeToVariable && api.variableName?.trim()
            ? [{ variable: api.variableName.trim() }]
            : []
      ).filter((rule) => rule.variable?.trim());
      if (writeTargets.length) {
        const variableNames = Array.from(new Set(writeTargets.map((rule) => rule.variable.trim())));
        // 左侧面板窄：徽标只显示第一个变量名（过长截断）+ 其余数量，完整清单放在 tooltip 里
        const shortName = variableNames[0].length > 10 ? `${variableNames[0].slice(0, 10)}…` : variableNames[0];
        const restCount = variableNames.length - 1;
        badges.push({
          label: restCount > 0 ? `变量 · ${shortName} +${restCount}` : `变量 · ${shortName}`,
          title: `接口返回的 data 写入页面变量「${variableNames.join('、')}」（${writeTargets.length} 条映射），每次加载成功都会更新；点击查看出参配置`,
          color: 'var(--success-color)',
          bg: 'color-mix(in srgb, var(--success-color) 12%, transparent)',
          onClick: () => openApiTab(api, 'response'),
        });
      }
      // 使用 Mock：运行时不会发出真实请求，列表上先给个提醒（点击落到 Mock 配置）
      if (api.useMock === true) {
        badges.push({
          label: 'Mock',
          title: '运行时不发送真实请求，直接使用 Mock 数据；点击查看 Mock 配置',
          color: 'var(--warning-color)',
          bg: 'color-mix(in srgb, var(--warning-color) 12%, transparent)',
          onClick: () => openApiTab(api, 'mock'),
        });
      }
      const isReference = api.source?.mode === 'reference';
      // L1 归属模块：reference 用自己的模块；自建接口用页面归属模块（模块数据来自 modules/detail）。
      // 取舍与 data.ts 的 effectiveInterceptors 一致：reference 缺 moduleId 时回落页面模块。
      const moduleId = isReference && api.source!.moduleId ? api.source!.moduleId : pageStore.moduleId;
      const moduleInterceptors = moduleId ? dataStore.moduleInterceptors[moduleId] : undefined;
      const pageInterceptors = pageStore.config?.props?.interceptors;
      const moduleRules = countInterceptorRules(moduleInterceptors);
      const pageRules = countInterceptorRules(pageInterceptors);
      const apiRules = countInterceptorRules(api.interceptors);
      const appendedRules = countRules(api.interceptorAfter);
      const total = moduleRules + pageRules + apiRules + appendedRules;
      if (total) {
        const parts = [`模块 ${moduleRules}`, `页面 ${pageRules}`, `本接口 ${apiRules}`];
        if (isReference) parts.push(`页面追加 ${appendedRules}`);
        badges.push({
          label: `拦截器 · ${total}`,
          title: `生效链：${parts.join(' · ')}；点击查看该接口「拦截器」Tab 洋葱视图`,
          color: 'var(--primary-color)',
          bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
          onClick: () => openApiTab(api, 'interceptor'),
        });
      }
      return badges;
    };

    // 多选删除：删除按钮平时不显示，列表头部「多选」进入勾选态（与 EventConfig 同模式）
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
    } = useMultiSelect(() => list.value);

    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个数据源吗？删除后不可恢复。`);
      if (!ok) return;
      checkedIndexes()
        .map((index) => list.value[index])
        .forEach((api) => pageStore.removeApi(api.id));
      cancelMulti();
    };

    /** 重建 apis 对象以保持插入顺序 */
    const handleReorder = (from: number, to: number) => {
      pageStore.reorderApi(from, to);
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
          <Button size="small" text type="primary" title="AI 生成数据源" onClick={openAi}>
            <RenderIcon icon="lucide:sparkles" size={13} />
          </Button>

          <div class={grow} />
          {list.value.length ? (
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
          {list.value.length === 0 ? (
            <PanelEmpty
              icon="lucide:plug"
              title="暂无数据源"
              hint="点击「新增」配置接口、从模块导入，或点星标按钮粘贴 cURL 生成"
            />
          ) : (
            <div class={listClass}>
              {list.value.map((api, index) => {
                return (
                  <DataItemRender
                    key={api.id}
                    sortType="PAGE_API"
                    index={index}
                    draggable={!multiMode.value}
                    onReorder={handleReorder}
                    name={api.name}
                    tag={api.sourceType}
                    description={api.description}
                    isReference={api.source?.mode === 'reference'}
                    multiMode={multiMode.value}
                    checked={isChecked(index)}
                    onToggleCheck={() => toggleCheck(index)}
                    onEdit={() => startEdit(api)}
                    onNameClick={(event) => {
                      event.stopPropagation();
                      openPreview(api);
                    }}
                    // 多选态同样保留变量 / 拦截器徽标：批量选择时也要能看清每条接口的配置
                    extraTags={badgesOf(api)}
                  />
                );
              })}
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

        <ApiDialog
          v-model={dialogVisible.value}
          data={editingApi.value}
          readonly={readonlyApi.value}
          editableContract={readonlyApi.value}
          initialTab={initialTab.value}
        />
        <ApiDialog v-model={draftVisible.value} data={null} draft={draftApi.value} />
        <AiInlineAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          title="AI 生成数据源"
          description="粘贴 cURL / 接口文档 / 样例响应，AI 会整理成一条新的 api 数据源；确认后打开新增弹框，检查无误再保存。"
          hint="应用会打开新增弹框并预填草稿（默认页面加载时自动请求），保存后才真正新增；已有的数据源不会被修改。"
          applyLabel="生成数据源"
          sceneRule={API_DRAFT_SCENE}
          buildContext={buildContext}
          parse={parseApiDraft}
          onApply={applyDraft}
          promptPlaceholder="粘贴 cURL / 接口文档 / 样例响应"
          examples={[
            '根据下面的 cURL 生成数据源：\ncurl -X POST https://example.com/api/device/page -H "Content-Type: application/json" -d \'{"page":1,"pageSize":20}\'',
            'GET /api/device/{id}，返回设备详情',
            'POST /device/page，按名称和状态分页查询设备，返回 { code, data: { list, total }, message }',
          ]}
        />
        <ImportDataSourceDialog v-model={importVisible.value} />
        <DataPreviewDialog v-model={previewVisible.value} title={previewTitle.value} value={previewValue.value} />
      </div>
    );
  },
});
