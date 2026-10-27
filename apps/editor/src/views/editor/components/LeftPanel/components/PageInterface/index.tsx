import { computed, defineComponent, reactive, ref } from 'vue';
import { ElCheckbox, ElScrollbar } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { useDataStore, usePageStore } from '@free-code/store';
import type { ApiDefinition, RequestInterceptors } from '@free-code/types';
import ApiDialog from './ApiDialog';
import ImportDataSourceDialog from './ImportDataSourceDialog';
import DataItemRender from '@/components/DataItemRender';
import type { DataItemBadge } from '@/components/DataItemRender';
import DataPreviewDialog from '@/components/DataPreviewDialog';
import { Button, PanelEmpty, PanelToolbar } from '@free-code/ui';
import { confirmDelete } from '@/utils/confirm';
import { hintTextClass } from '../../../../styles/editorUi';

/** 启用规则计数（enabled !== false 才算） */
const countRules = (rules?: Array<{ enabled?: boolean }> | null) =>
  (rules || []).filter((rule) => rule && rule.enabled !== false).length;
const countInterceptorRules = (interceptors?: RequestInterceptors | null) =>
  countRules(interceptors?.before) + countRules(interceptors?.after);

const grow = 'flex-1';
const listClass = 'flex flex-col gap-2 pt-2.5 px-3 pb-4';
const opRow = 'flex items-center gap-2 px-3 py-2 border-t border-border-light';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const dataStore = useDataStore();
    const dialogVisible = ref(false);
    const importVisible = ref(false);
    const editingApi = ref<ApiDefinition | null>(null); // 正在编辑的数据源，null 表示新增
    const readonlyApi = ref(false);
    /** 打开弹窗时默认激活的 Tab（列表徽标点击 → 直接落到「拦截器」Tab） */
    const initialTab = ref('request');
    const previewVisible = ref(false);
    const previewValue = ref<ApiDefinition | null>(null);
    const previewTitle = ref('数据源数据');

    /** 点击数据源名称：打开 JSON 预览 */
    const openPreview = (api: ApiDefinition) => {
      previewValue.value = { ...api };
      previewTitle.value = `数据源 · ${api.name}`;
      previewVisible.value = true;
    };

    const apis = computed(() => pageStore.apis || {});
    const list = computed(() => Object.values(apis.value));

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

    /** 打开弹窗并落到指定 Tab（拦截器徽标入口） */
    const openApiTab = (api: ApiDefinition, tab: string) => {
      editingApi.value = api;
      readonlyApi.value = api.source?.mode === 'reference';
      initialTab.value = tab;
      dialogVisible.value = true;
    };

    /**
     * 接口列表行徽标：
     * - 变量目标：返回 data 写入页面变量时显示（可多条字段级映射，合并成一条徽标），点击落到「出参」Tab
     * - 拦截器生效链：按该接口有效链统计模块(L1)/页面(L2)/本接口(L3)/页面追加，
     *   任一启用规则即显示；点击打开「拦截器」Tab 洋葱。
     *   L1 对所有接口生效：reference 用自己 source.moduleId，自建接口用页面归属模块。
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

    // ===== 多选删除（与 EventConfig 同模式：删除按钮平时不显示，列表头部「多选」进入勾选态）=====
    const multiMode = ref(false);
    const checked = reactive<Record<number, boolean>>({});

    const clearChecked = () => {
      Object.keys(checked).forEach((key) => delete checked[Number(key)]);
    };
    const toggleMulti = () => {
      multiMode.value = !multiMode.value;
      if (!multiMode.value) clearChecked();
    };
    const cancelMulti = () => {
      multiMode.value = false;
      clearChecked();
    };
    const isChecked = (index: number) => !!checked[index];
    const toggleCheck = (index: number) => (checked[index] = !checked[index]);
    const selectedCount = () => Object.values(checked).filter(Boolean).length;
    const isAllChecked = () => list.value.length > 0 && list.value.every((_, index) => !!checked[index]);
    const toggleAll = (value: boolean) => {
      list.value.forEach((_, index) => (checked[index] = value));
    };
    /** 批量删除勾选数据源（带二次确认），删除后退出多选 */
    const removeSelected = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 个数据源吗？删除后不可恢复。`);
      if (!ok) return;
      list.value.filter((_, index) => checked[index]).forEach((api) => pageStore.removeApi(api.id));
      cancelMulti();
    };

    /** 数据源拖拽排序（重建 apis 对象保持插入顺序） */
    const handleReorder = (from: number, to: number) => {
      pageStore.reorderApi(from, to);
    };

    return () => (
      <div class="flex flex-col h-full">
        <PanelToolbar>
          <Button type="primary" size="small" onClick={startCreate}>
            新增
          </Button>
          <Button size="small" onClick={() => (importVisible.value = true)}>
            从模块导入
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
                <span class={hintTextClass}>已选 {selectedCount()}</span>
              </>
            ) : (
              <>
                <span class={hintTextClass}>{list.value.length} 项</span>
                <Button size="small" text type="primary" onClick={toggleMulti}>
                  多选
                </Button>
              </>
            )
          ) : null}
        </PanelToolbar>

        <ElScrollbar class="flex-1 min-h-0">
          {list.value.length === 0 ? (
            <PanelEmpty icon="lucide:plug" title="暂无数据源" hint="点击「新增」配置接口，或从模块导入已有数据源" />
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
        <ImportDataSourceDialog v-model={importVisible.value} />
        <DataPreviewDialog v-model={previewVisible.value} title={previewTitle.value} value={previewValue.value} />
      </div>
    );
  },
});
