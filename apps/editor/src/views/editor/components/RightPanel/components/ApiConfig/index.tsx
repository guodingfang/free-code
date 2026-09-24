import { computed, defineComponent, onMounted, ref } from 'vue';
import {
  ElButton,
  ElCollapse,
  ElCollapseItem,
  ElInput,
  ElOption,
  ElOptionGroup,
  ElScrollbar,
  ElSelect,
  ElTag,
  ElTooltip,
} from 'element-plus';
import { css } from '@emotion/css';
import { JsonViewer } from '@free-code/ui';
import { get } from 'lodash-es';
import { cs, resolveExpressions } from '@free-code/utils';
import { applyTransforms } from '@free-code/components';
import { buildExpressionContext, useDataStore, useDictStore, useEditorStore, usePageStore } from '@free-code/store';
import type { ApiRef, ApiTransform } from '@free-code/types';
import { getDictList } from '@/api/dict';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { confirmDelete } from '@/utils/confirm';
import TransformRuleDialog from './TransformRuleDialog';

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const label = css({ fontSize: '12px', color: '#909399' });
const emptyHint = css({ fontSize: '12px', color: '#c0c4cc', padding: '4px 0' });
const ruleRow = css({
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
const ruleSummary = css({
  flex: '1',
  minWidth: '0',
  fontSize: '12px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  width: '100%',
});

/** 选中的数据源类型 */
type SourceKind = 'none' | 'api' | 'dict';

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const dataStore = useDataStore();
    const dictStore = useDictStore();

    const selected = computed(() => editorStore.selectElementMap);
    const apiRef = computed<Partial<ApiRef>>(() => (selected.value?.config?.api as Partial<ApiRef>) || {});
    const apis = computed(() => pageStore.apis || {});
    const pageDicts = computed(() => pageStore.dicts || []);

    // 预加载页面字典到 dictStore
    onMounted(() => {
      pageDicts.value.forEach((dict) => dictStore.ensureLoaded(dict.dictType));
    });

    // 当前选中类型
    const sourceKind = computed<SourceKind>(() => {
      if (apiRef.value.apiId) return 'api';
      if (apiRef.value.dictType) return 'dict';
      return 'none';
    });

    // 统一选择器的值：API 用 `api:${id}`，字典用 `dict:${dictType}`
    const selectValue = computed(() => {
      if (apiRef.value.apiId) return `api:${apiRef.value.apiId}`;
      if (apiRef.value.dictType) return `dict:${apiRef.value.dictType}`;
      return '';
    });

    const onSelectSource = (value: string) => {
      if (!value) {
        // 清除
        editorStore.editElementApi({ apiId: null, sourceField: '', transforms: undefined, dictType: undefined });
        return;
      }
      if (value.startsWith('api:')) {
        const id = value.slice(4);
        editorStore.editElementApi({
          apiId: id,
          sourceField: apiRef.value.sourceField || '',
          transforms: apiRef.value.transforms,
          dictType: undefined,
        });
      } else if (value.startsWith('dict:')) {
        const dictType = value.slice(5);
        editorStore.editElementApi({
          apiId: null,
          sourceField: '',
          transforms: undefined,
          dictType,
        });
      }
    };

    const onSourceField = (value: string) => {
      const item = selected.value;
      if (!item?.config) return;
      if (!item.config.api || typeof item.config.api !== 'object') {
        item.config.api = { apiId: null, sourceField: '' };
      }
      item.config.api.sourceField = value;
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    // API 运行时状态
    const apiState = computed(() => {
      const id = apiRef.value.apiId;
      return id ? dataStore.states[id] : null;
    });

    // 字典运行时状态
    const dictState = computed(() => {
      const dictType = apiRef.value.dictType;
      return dictType ? dictStore.dicts?.[dictType] : null;
    });

    const transforms = computed<ApiTransform[]>(() => apiRef.value.transforms || []);

    /** 渲染数据预览 */
    const renderedData = computed(() => {
      if (sourceKind.value === 'api' && apiState.value) {
        const resolved = apiRef.value.sourceField
          ? get(apiState.value.data, apiRef.value.sourceField)
          : apiState.value.data;
        const context = buildExpressionContext(dataStore.states);
        const transformed =
          Array.isArray(apiRef.value.transforms) && apiRef.value.transforms.length
            ? applyTransforms(resolved, apiRef.value.transforms, context)
            : resolved;
        return resolveExpressions(transformed, context);
      }
      if (sourceKind.value === 'dict' && dictState.value) {
        const items = dictState.value.items || [];
        return items.map((item: any) => ({ label: item.label, value: item.code }));
      }
      return null;
    });

    const isLoading = computed(() => {
      if (sourceKind.value === 'api') return apiState.value?.loading;
      if (sourceKind.value === 'dict') return dictState.value?.loading;
      return false;
    });

    const hasError = computed(() => {
      if (sourceKind.value === 'api') return apiState.value?.error;
      if (sourceKind.value === 'dict') return dictState.value?.error;
      return false;
    });

    // —— 转换规则（仅 API 模式）——
    const commit = () => {
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    const ensureApi = (): ApiRef | null => {
      const item = selected.value;
      if (!item?.config) return null;
      if (!item.config.api || typeof item.config.api !== 'object') {
        item.config.api = { apiId: null, sourceField: '' };
      }
      return item.config.api;
    };

    const ruleDialog = ref(false);
    const editingRule = ref<ApiTransform | null>(null);
    const openAddRule = () => {
      editingRule.value = null;
      ruleDialog.value = true;
    };
    const openEditRule = (rule: ApiTransform) => {
      editingRule.value = rule;
      ruleDialog.value = true;
    };

    const onRuleSaved = (rule: ApiTransform) => {
      const api = ensureApi();
      if (!api) return;
      const list = api.transforms || (api.transforms = []);
      if (editingRule.value) {
        const index = list.indexOf(editingRule.value);
        if (index >= 0) list[index] = rule;
      } else {
        list.push(rule);
      }
      commit();
    };

    const removeRule = async (rule: ApiTransform) => {
      const ok = await confirmDelete('确定删除该转换规则吗？删除后不可恢复。');
      if (!ok) return;
      const list = selected.value?.config?.api?.transforms;
      if (!list) return;
      const index = list.indexOf(rule);
      if (index >= 0) list.splice(index, 1);
      commit();
    };

    const reorderRule = (from: number, to: number) => {
      const list = selected.value?.config?.api?.transforms;
      if (!list || list.length < 2) return;
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      commit();
    };

    const getRuleSummary = (rule: ApiTransform): string => {
      const prefix = rule.path ? `[${rule.path}] ` : '';
      if (rule.type === 'rename') return `${prefix}重命名 ${rule.from} → ${rule.to}`;
      if (rule.type === 'setValue') return `${prefix}${rule.field} = ${rule.value}`;
      if (rule.type === 'mapTo') {
        const entries = Object.entries(rule.mapping);
        if (!entries.length) return `${prefix}字段投影（空）`;
        return `${prefix}投影 ${entries.map(([target, source]) => `${target}←${source}`).join('、')}`;
      }
      return rule.valueField
        ? `${prefix}键值字典 ${rule.keyField} → ${rule.valueField}`
        : `${prefix}键值字典 ${rule.keyField} → 整行`;
    };

    const activePreview = ref<string[]>(['rendered']);
    const activeRaw = ref<string[]>([]);

    return () => {
      if (!selected.value) {
        return (
          <div class={box}>
            <div class={label}>请先选中一个组件</div>
          </div>
        );
      }

      return (
        <ElScrollbar class={css(cs.flex, cs.fd_c, cs.hei_100)}>
          <div class={box}>
            <div class={label}>数据源</div>
            <ElSelect
              modelValue={selectValue.value}
              onUpdate:modelValue={onSelectSource}
              placeholder="选择数据源"
              clearable
              style={{ width: '100%' }}
            >
              {Object.keys(apis.value).length > 0 ? (
                <ElOptionGroup label="数据接口">
                  {Object.entries(apis.value).map(([id, api]) => (
                    <ElOption key={`api:${id}`} label={api.name || id} value={`api:${id}`} />
                  ))}
                </ElOptionGroup>
              ) : null}
              {pageDicts.value.length > 0 ? (
                <ElOptionGroup label="字典">
                  {pageDicts.value.map((dict) => (
                    <ElOption key={`dict:${dict.dictType}`} value={`dict:${dict.dictType}`} label={dict.dictTypeName} />
                  ))}
                </ElOptionGroup>
              ) : null}
            </ElSelect>
          </div>

          {/* 原始数据（sourceField 提取前） */}
          {sourceKind.value === 'api' && apiState.value ? (
            <div class={box}>
              <ElCollapse
                modelValue={activeRaw.value}
                onUpdate:modelValue={(value) => {
                  activeRaw.value = Array.isArray(value) ? (value as string[]) : value != null ? [String(value)] : [];
                }}
              >
                <ElCollapseItem
                  name="raw"
                  title={`原始数据${isLoading.value ? ' · 加载中…' : hasError.value ? ' · 加载失败' : ''}`}
                >
                  <div style={{ height: '200px' }}>
                    <JsonViewer value={apiState.value.data} boxed />
                  </div>
                </ElCollapseItem>
              </ElCollapse>
            </div>
          ) : null}

          {/* API 模式：sourceField */}
          {sourceKind.value === 'api' ? (
            <div class={box}>
              <div class={label}>字段路径 sourceField（留空取整个数据）</div>
              <ElInput
                modelValue={apiRef.value.sourceField || ''}
                onUpdate:modelValue={onSourceField}
                placeholder="如 list、a.b"
              />
            </div>
          ) : null}

          {/* 转换规则（仅 API 模式） */}
          {sourceKind.value === 'api' ? (
            <div class={box}>
              <div class={label}>数据处理（按顺序执行，不改动原始数据源）</div>
              {transforms.value.length === 0 ? <div class={emptyHint}>暂无转换规则</div> : null}
              {transforms.value.map((rule, index) => (
                <SortableRow
                  type="API_TRANSFORM"
                  key={index}
                  index={index}
                  draggable
                  onReorder={(from: number, to: number) => reorderRule(from, to)}
                >
                  {({ drag }: { drag: (element: any) => void }) => (
                    <div class={ruleRow}>
                      <DragHandle drag={drag} />
                      <ElTooltip
                        content={getRuleSummary(rule)}
                        effect="dark"
                        placement="top"
                        show-after={300}
                        style={{ flex: '1', minWidth: '0' }}
                      >
                        <div class={ruleSummary}>{getRuleSummary(rule)}</div>
                      </ElTooltip>
                      <div>
                        <ElButton size="small" onClick={() => openEditRule(rule)}>
                          编辑
                        </ElButton>
                        <ElButton size="small" type="danger" onClick={() => removeRule(rule)}>
                          删除
                        </ElButton>
                      </div>
                    </div>
                  )}
                </SortableRow>
              ))}
              <ElButton onClick={openAddRule}>添加转换规则</ElButton>
            </div>
          ) : null}

          {/* 数据预览 */}
          {renderedData.value !== null ? (
            <div class={box}>
              <ElCollapse
                modelValue={activePreview.value}
                onUpdate:modelValue={(value) => {
                  activePreview.value = Array.isArray(value)
                    ? (value as string[])
                    : value != null
                      ? [String(value)]
                      : [];
                }}
              >
                <ElCollapseItem
                  name="rendered"
                  title={`预览数据${
                    sourceKind.value === 'api' && transforms.value.length
                      ? `（已应用 ${transforms.value.length} 条转换）`
                      : sourceKind.value === 'dict'
                        ? '（字典项 → label/value）'
                        : '（sourceField 提取结果）'
                  }${isLoading.value ? ' · 加载中…' : hasError.value ? ' · 加载失败' : ''}`}
                >
                  <div style={{ height: '200px' }}>
                    <JsonViewer value={renderedData.value} boxed />
                  </div>
                </ElCollapseItem>
              </ElCollapse>
            </div>
          ) : null}

          <TransformRuleDialog
            modelValue={ruleDialog.value}
            rule={editingRule.value}
            onUpdate:modelValue={(value: boolean) => {
              ruleDialog.value = value;
            }}
            onSaved={onRuleSaved}
          />
        </ElScrollbar>
      );
    };
  },
});
