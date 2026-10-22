import { computed, defineComponent, ref, watch } from 'vue';
import { ElInput, ElOption, ElOptionGroup, ElScrollbar, ElSelect, ElTooltip } from 'element-plus';
import { ChevronDown, Database, Link2, Pencil, Plus, Trash2 } from '@free-code/icons';
import { JsonViewer, PanelEmpty } from '@free-code/ui';
import { get } from 'lodash-es';
import { resolveExpressions } from '@free-code/utils';
import { applyTransforms } from '@free-code/components';
import { buildExpressionContext, useDataStore, useDictStore, useEditorStore, usePageStore } from '@free-code/store';
import type { ApiRef, ApiTransform } from '@free-code/types';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { confirmDelete } from '@/utils/confirm';
import { cn } from '@/utils/cn';
import {
  Title,
  Field,
  addButtonClass,
  cardClass,
  dangerIconButtonClass,
  dotClass,
  hintClass,
  iconButtonClass,
  mutedHintClass,
  subtleCardClass,
} from '../common';
import TransformRuleDialog from './TransformRuleDialog';

/** 选中的数据源类型 */
type SourceKind = 'none' | 'api' | 'dict';

const stackClass = 'flex flex-col gap-2 px-4 mb-3';

const statusPillClass =
  'inline-flex items-center gap-1 shrink-0 h-5 px-1.5 rounded-full bg-background-white text-[10.5px] leading-5 whitespace-nowrap';

const boundNameClass =
  'min-w-0 overflow-hidden text-[12px] font-semibold text-ellipsis whitespace-nowrap text-foreground-emphasis';

const boundMetaClass =
  'min-w-0 overflow-hidden font-mono text-[10.5px] text-ellipsis whitespace-nowrap text-foreground-disabled';

const chipBase =
  'inline-flex items-center h-6 px-2 rounded-md border font-mono text-[11px] leading-5 cursor-pointer transition-colors duration-150 focus-visible:outline-2 focus-visible:outline-offset-1 focus-visible:outline-[var(--border-color-focus)]';
const chipIdle =
  'border-border-light bg-background-white text-foreground-secondary hover:border-border-strong hover:text-foreground';
const chipActive = 'border-primary bg-[color-mix(in_srgb,var(--primary-color)_10%,transparent)] text-primary';

const ruleRowClass =
  'flex items-center gap-1.5 h-9 pl-1 pr-1.5 rounded-lg border border-border-light bg-background-white transition-colors duration-150 hover:border-border-strong';

const ruleIndexClass =
  'inline-flex items-center justify-center shrink-0 w-4.5 h-4.5 rounded-full bg-background-subtle font-mono text-[10px] text-foreground-secondary';

const ruleSummaryClass = 'flex-1 min-w-0 overflow-hidden text-[12px] text-foreground text-ellipsis whitespace-nowrap';

const jsonHeaderClass =
  'flex items-center gap-2 w-full h-9 px-2.5 border-0 bg-background-subtle font-[inherit] text-[12px] font-semibold text-foreground cursor-pointer transition-colors duration-150 hover:bg-background-hover focus-visible:outline-2 focus-visible:outline-offset-[-2px] focus-visible:outline-[var(--border-color-focus)]';

/** 状态点 / 文字的语义色 */
const TONE_DOT: Record<string, string> = {
  success: 'bg-success',
  warning: 'bg-warning',
  danger: 'bg-danger',
  muted: 'bg-foreground-disabled',
};
const TONE_TEXT: Record<string, string> = {
  success: 'text-success',
  warning: 'text-warning',
  danger: 'text-danger',
  muted: 'text-foreground-disabled',
};

/** 数据预览折叠卡：标题 + 概要 + 200px JSON 区 */
const JsonPanel = defineComponent({
  name: 'PanelJsonViewer',
  props: {
    title: { type: String, required: true },
    meta: { type: String, default: '' },
    value: { default: null },
    defaultOpen: { type: Boolean, default: true },
  },
  setup(props) {
    const open = ref(props.defaultOpen);
    return () => (
      <div class={cardClass}>
        <button
          type="button"
          class={jsonHeaderClass}
          aria-expanded={open.value}
          onClick={() => (open.value = !open.value)}
        >
          <span class="flex-1 min-w-0 overflow-hidden text-ellipsis whitespace-nowrap">{props.title}</span>
          {props.meta ? (
            <span class="shrink-0 font-normal text-[10.5px] text-foreground-disabled">{props.meta}</span>
          ) : null}
          <ChevronDown
            size={14}
            strokeWidth={1.9}
            class={cn(
              'shrink-0 text-foreground-secondary transition-transform duration-150',
              open.value ? 'rotate-180' : '',
            )}
          />
        </button>
        {open.value ? (
          <div class="border-t border-border-light" style={{ height: '200px' }}>
            <JsonViewer value={props.value} boxed />
          </div>
        ) : null}
      </div>
    );
  },
});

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

    // 预加载页面字典到 dictStore（页面里新增的字典也要跟上）
    watch(pageDicts, (list) => list.forEach((dict) => dictStore.ensureLoaded(dict.dictType)), { immediate: true });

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

    /** 已绑定对象的可读名称 */
    const boundLabel = computed(() => {
      if (sourceKind.value === 'api') {
        const id = apiRef.value.apiId || '';
        return apis.value[id]?.name || id || '未命名接口';
      }
      if (sourceKind.value === 'dict') {
        const dictType = apiRef.value.dictType || '';
        const dict = pageDicts.value.find((item) => item.dictType === dictType);
        return dict?.dictTypeName || dictType;
      }
      return '';
    });

    const boundMeta = computed(() => {
      if (sourceKind.value === 'api') return `接口 · ${apiRef.value.apiId}`;
      if (sourceKind.value === 'dict') return `字典 · ${apiRef.value.dictType}`;
      return '';
    });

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

    /** 顶部状态：加载中 / 失败 / 就绪 */
    const status = computed(() => {
      if (sourceKind.value === 'none') return null;
      if (isLoading.value) return { label: '加载中', tone: 'warning' };
      if (hasError.value) return { label: '加载失败', tone: 'danger' };
      if (!renderedData.value) return { label: '暂无数据', tone: 'muted' };
      return { label: '已就绪', tone: 'success' };
    });

    /** 数据概要：数组给条数，对象给字段数 */
    const summarize = (data: any): string => {
      if (Array.isArray(data)) return `共 ${data.length} 条`;
      if (data && typeof data === 'object') return `${Object.keys(data).length} 个字段`;
      if (data === null || data === undefined) return '';
      return typeof data;
    };

    /** 原始数据是对象时，顶层字段可以直接点选为 sourceField */
    const sourceKeys = computed<string[]>(() => {
      const data = apiState.value?.data;
      if (!data || typeof data !== 'object' || Array.isArray(data)) return [];
      return Object.keys(data).slice(0, 12);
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

    return () => {
      if (!selected.value) {
        return (
          <div class="h-full">
            <PanelEmpty icon="lucide:database" title="未选中组件" hint="选中组件后，可以为它绑定接口或字典作为数据源" />
          </div>
        );
      }

      const previewMeta = summarize(renderedData.value);
      const rawData = apiState.value?.data;
      const rawMeta = summarize(rawData);

      return (
        <ElScrollbar class="h-full">
          <div class="flex flex-col pb-4">
            {/* 数据源绑定 */}
            <Title label="数据源" />
            <div class={stackClass}>
              <ElSelect
                modelValue={selectValue.value}
                onUpdate:modelValue={onSelectSource}
                placeholder="选择数据接口或字典"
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
                      <ElOption
                        key={`dict:${dict.dictType}`}
                        value={`dict:${dict.dictType}`}
                        label={dict.dictTypeName}
                      />
                    ))}
                  </ElOptionGroup>
                ) : null}
              </ElSelect>

              {sourceKind.value !== 'none' ? (
                <div class={subtleCardClass}>
                  <Database size={14} strokeWidth={1.9} class="shrink-0 text-foreground-secondary" />
                  <div class="flex flex-col min-w-0 flex-1 gap-1.5">
                    <span class={boundNameClass} title={boundLabel.value}>
                      {boundLabel.value}
                    </span>
                    <span class={boundMetaClass} title={boundMeta.value}>
                      {boundMeta.value}
                    </span>
                  </div>
                  {status.value ? (
                    <span class={cn(statusPillClass, TONE_TEXT[status.value.tone])} title={status.value.label}>
                      <span class={cn(dotClass, TONE_DOT[status.value.tone])} />
                      {status.value.label}
                    </span>
                  ) : null}
                </div>
              ) : (
                <div class={mutedHintClass}>未绑定数据源时，组件只使用属性面板里的静态配置。</div>
              )}
            </div>

            {/* 字段路径（仅 API） */}
            {sourceKind.value === 'api' ? (
              <>
                <Title label="字段路径" />
                <div class={stackClass}>
                  <Field label="字段路径" note="sourceField · 留空取整个数据">
                    <ElInput
                      modelValue={apiRef.value.sourceField || ''}
                      onUpdate:modelValue={onSourceField}
                      placeholder="如 list、a.b"
                      clearable
                      v-slots={{ prefix: () => <Link2 size={13} strokeWidth={1.9} /> }}
                    />
                  </Field>
                  {sourceKeys.value.length ? (
                    <div class="flex flex-col gap-1.5">
                      <span class="text-[11px] text-foreground-disabled">点选顶层字段快速填入</span>
                      <div class="flex flex-wrap gap-1.5">
                        {sourceKeys.value.map((key) => {
                          const active = apiRef.value.sourceField === key;
                          return (
                            <button
                              key={key}
                              type="button"
                              class={cn(chipBase, active ? chipActive : chipIdle)}
                              title={active ? `取消选择 ${key}` : `填入 ${key}`}
                              onClick={() => onSourceField(active ? '' : key)}
                            >
                              {key}
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  ) : null}
                </div>
              </>
            ) : null}

            {/* 数据处理（仅 API） */}
            {sourceKind.value === 'api' ? (
              <>
                <Title label="数据处理" />
                <div class={stackClass}>
                  {transforms.value.length === 0 ? (
                    <div class={mutedHintClass}>暂无转换规则，数据会原样传给组件。</div>
                  ) : null}
                  {transforms.value.map((rule, index) => (
                    <SortableRow
                      type="API_TRANSFORM"
                      key={index}
                      index={index}
                      draggable
                      onReorder={(from: number, to: number) => reorderRule(from, to)}
                    >
                      {({ drag }: { drag: (element: any) => void }) => (
                        <div class={ruleRowClass}>
                          <DragHandle drag={drag} />
                          <span class={ruleIndexClass}>{index + 1}</span>
                          {/* ElTooltip 会把落点包成一层触发器，flex 撑满要挂在外层（与旧实现一致） */}
                          <ElTooltip
                            content={getRuleSummary(rule)}
                            effect="dark"
                            placement="top"
                            show-after={300}
                            style={{ flex: '1', minWidth: '0' }}
                          >
                            <span class={ruleSummaryClass} title={getRuleSummary(rule)}>
                              {getRuleSummary(rule)}
                            </span>
                          </ElTooltip>
                          <div class="flex items-center gap-0.5 shrink-0">
                            <ElTooltip content="编辑规则" placement="top">
                              <button
                                type="button"
                                class={iconButtonClass}
                                aria-label="编辑规则"
                                onClick={() => openEditRule(rule)}
                              >
                                <Pencil size={13} strokeWidth={1.9} />
                              </button>
                            </ElTooltip>
                            <ElTooltip content="删除规则" placement="top">
                              <button
                                type="button"
                                class={dangerIconButtonClass}
                                aria-label="删除规则"
                                onClick={() => removeRule(rule)}
                              >
                                <Trash2 size={13} strokeWidth={1.9} />
                              </button>
                            </ElTooltip>
                          </div>
                        </div>
                      )}
                    </SortableRow>
                  ))}
                  <button type="button" class={addButtonClass} onClick={openAddRule}>
                    <Plus size={13} strokeWidth={2} />
                    添加转换规则
                  </button>
                  <div class={hintClass}>按顺序执行，不改动原始数据源；拖拽左侧把手可调整顺序。</div>
                </div>
              </>
            ) : null}

            {/* 数据预览 */}
            {renderedData.value !== null ? (
              <>
                <Title label="数据预览" />
                <div class={stackClass}>
                  <JsonPanel
                    title="预览数据"
                    meta={`${previewMeta}${sourceKind.value === 'dict' ? ' · 字典项 → label/value' : transforms.value.length ? ` · 已应用 ${transforms.value.length} 条转换` : ''}`}
                    value={renderedData.value}
                  />
                  {sourceKind.value === 'api' && apiState.value ? (
                    <JsonPanel title="原始数据" meta={rawMeta} value={rawData} defaultOpen={false} />
                  ) : null}
                </div>
              </>
            ) : null}

            <TransformRuleDialog
              modelValue={ruleDialog.value}
              rule={editingRule.value}
              onUpdate:modelValue={(value: boolean) => {
                ruleDialog.value = value;
              }}
              onSaved={onRuleSaved}
            />
          </div>
        </ElScrollbar>
      );
    };
  },
});
