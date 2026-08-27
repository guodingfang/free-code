import { computed, defineComponent, ref } from 'vue';
import { ElButton, ElCollapse, ElCollapseItem, ElInput, ElOption, ElSelect, ElTooltip } from 'element-plus';
import { css } from '@emotion/css';
import { JsonViewer } from '@free-code/ui';
import { get } from 'lodash-es';
import { resolveExpressions } from '@free-code/utils';
import { applyTransforms } from '@free-code/components';
import { buildExpressionContext, useDataStore, useEditorStore, usePageStore } from '@free-code/store';
import type { ApiRef, ApiTransform } from '@free-code/types';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { confirmDelete } from '@/utils/confirm';
import TransformRuleDialog from './TransformRuleDialog';

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const label = css({ fontSize: '12px', color: '#909399' });
const emptyHint = css({ fontSize: '12px', color: '#c0c4cc', padding: '4px 0' });
/** 转换规则行：紧凑单行摘要 + 编辑/删除，可拖拽排序 */
const ruleRow = css({
  height: '32px',
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
/** 规则摘要：单行、超长省略号（flex 弹性收缩由 tooltip 外层承担） */
const ruleSummary = css({
  flex: '1',
  minWidth: '0',
  fontSize: '12px',
  overflow: 'hidden',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
  width: '100%',
});

export default defineComponent({
  setup() {
    const pageStore = usePageStore();
    const editorStore = useEditorStore();
    const dataStore = useDataStore();

    const selected = computed(() => editorStore.selectElementMap);
    const apiRef = computed<Partial<ApiRef>>(() => (selected.value?.config?.api as Partial<ApiRef>) || {});
    const apis = computed(() => pageStore.apis || {});

    const onSelectApi = (val: string) => {
      // 显式保留 sourceField / transforms，避免整体替换 config.api 时把转换规则冲掉
      editorStore.editElementApi({
        apiId: val || null,
        sourceField: apiRef.value.sourceField || '',
        transforms: apiRef.value.transforms,
      });
    };

    const onSourceField = (val: string) => {
      const item = selected.value;
      if (!item?.config) return;
      if (!item.config.api || typeof item.config.api !== 'object') {
        item.config.api = { apiId: null, sourceField: '' };
      }
      item.config.api.sourceField = val;
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    const state = computed(() => {
      const id = apiRef.value.apiId;
      return id ? dataStore.states[id] : null;
    });

    const transforms = computed<ApiTransform[]>(() => apiRef.value.transforms || []);

    /** 与 resolveConfig 完全一致的「渲染数据」：sourceField 提取 → 转换管道 → 表达式求值 */
    const renderedData = computed(() => {
      const st = state.value;
      if (!st) return null;
      const resolved = apiRef.value.sourceField ? get(st.data, apiRef.value.sourceField) : st.data;
      const ctx = buildExpressionContext(dataStore.states);
      const transformed =
        Array.isArray(apiRef.value.transforms) && apiRef.value.transforms.length
          ? applyTransforms(resolved, apiRef.value.transforms, ctx)
          : resolved;
      return resolveExpressions(transformed, ctx);
    });

    // ===== 转换规则写回（直接 mutation + isUpdateToolbar 切换，与 onSourceField 一致）=====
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

    // —— 规则弹窗（新增/编辑同一 Dialog，rule 为 null 表示新增）——
    const ruleDialog = ref(false);
    const editingRule = ref<ApiTransform | null>(null);

    const openAddRule = () => {
      editingRule.value = null;
      ruleDialog.value = true;
    };

    const openEditRule = (t: ApiTransform) => {
      editingRule.value = t;
      ruleDialog.value = true;
    };

    const onRuleSaved = (rule: ApiTransform) => {
      const api = ensureApi();
      if (!api) return;
      const list = api.transforms || (api.transforms = []);
      if (editingRule.value) {
        const idx = list.indexOf(editingRule.value);
        if (idx >= 0) list[idx] = rule;
      } else {
        list.push(rule);
      }
      commit();
    };

    const removeRule = async (t: ApiTransform) => {
      const ok = await confirmDelete('确定删除该转换规则吗？删除后不可恢复。');
      if (!ok) return;
      const list = selected.value?.config?.api?.transforms;
      if (!list) return;
      const idx = list.indexOf(t);
      if (idx >= 0) list.splice(idx, 1);
      commit();
    };

    const reorderRule = (from: number, to: number) => {
      const list = selected.value?.config?.api?.transforms;
      if (!list || list.length < 2) return;
      const [moved] = list.splice(from, 1);
      list.splice(to, 0, moved);
      commit();
    };

    const getRuleSummary = (t: ApiTransform): string => {
      if (t.type === 'rename') return `重命名 ${t.from} → ${t.to}`;
      if (t.type === 'setValue') return `${t.field} = ${t.value}`;
      if (t.type === 'mapTo') {
        const entries = Object.entries(t.mapping);
        if (!entries.length) return '字段投影（空）';
        return `投影 ${entries.map(([target, source]) => `${target}←${source}`).join('、')}`;
      }
      return t.valueField ? `键值字典 ${t.keyField} → ${t.valueField}` : `键值字典 ${t.keyField} → 整行`;
    };

    // —— 预览折叠面板：渲染数据默认展开，原始数据默认收起 ——
    const activePreview = ref<string[]>(['rendered']);

    return () => {
      if (!selected.value) {
        return (
          <div class={box}>
            <div class={label}>请先选中一个组件</div>
          </div>
        );
      }
      return (
        <div>
          <div class={box}>
            <div class={label}>数据源</div>
            <ElSelect
              modelValue={apiRef.value.apiId ?? ''}
              onUpdate:modelValue={onSelectApi}
              placeholder="选择数据源"
              clearable
            >
              {Object.entries(apis.value).map(([id, api]) => (
                <ElOption key={id} label={api.name || id} value={id} />
              ))}
            </ElSelect>

            <div class={label}>字段路径 sourceField（留空取整个数据）</div>
            <ElInput
              modelValue={apiRef.value.sourceField || ''}
              onUpdate:modelValue={onSourceField}
              placeholder="如 list、a.b"
            />
          </div>

          {apiRef.value.apiId ? (
            <div class={box}>
              <div class={label}>数据处理（按顺序执行，不改动原始数据源）</div>
              {transforms.value.length === 0 ? <div class={emptyHint}>暂无转换规则</div> : null}
              {transforms.value.map((t, i) => (
                <SortableRow
                  type="API_TRANSFORM"
                  key={i}
                  index={i}
                  draggable
                  onReorder={(from: number, to: number) => reorderRule(from, to)}
                >
                  {({ drag }: { drag: (el: any) => void }) => (
                    <div class={ruleRow}>
                      <DragHandle drag={drag} />
                      <ElTooltip
                        content={getRuleSummary(t)}
                        effect="dark"
                        placement="top"
                        show-after={300}
                        style={{ flex: '1', minWidth: '0' }}
                      >
                        <div class={ruleSummary}>{getRuleSummary(t)}</div>
                      </ElTooltip>
                      <div>
                        <ElButton size="small" onClick={() => openEditRule(t)}>
                          编辑
                        </ElButton>
                        <ElButton size="small" type="danger" onClick={() => removeRule(t)}>
                          删除
                        </ElButton>
                      </div>
                    </div>
                  )}
                </SortableRow>
              ))}
              <ElButton size="small" onClick={openAddRule}>
                添加转换规则
              </ElButton>
            </div>
          ) : null}

          {state.value ? (
            <div class={box}>
              <ElCollapse
                modelValue={activePreview.value}
                onUpdate:modelValue={(v) => {
                  // CollapseModelValue 可能是 string | number | string[] | null，归一化为 string[]
                  activePreview.value = Array.isArray(v) ? (v as string[]) : v != null ? [String(v)] : [];
                }}
              >
                <ElCollapseItem
                  name="rendered"
                  title={`渲染数据${
                    Array.isArray(apiRef.value.transforms) && apiRef.value.transforms.length
                      ? `（已应用 ${apiRef.value.transforms.length} 条转换）`
                      : '（sourceField 提取结果）'
                  }${state.value.loading ? ' · 加载中…' : state.value.error ? ' · 加载失败' : ''}`}
                >
                  <div style={{ height: '200px' }}>
                    <JsonViewer value={renderedData.value} boxed />
                  </div>
                </ElCollapseItem>
                <ElCollapseItem name="raw" title="原始数据（dataStore 原始值，不经转换）">
                  <div style={{ height: '200px' }}>
                    <JsonViewer value={state.value.data} boxed />
                  </div>
                </ElCollapseItem>
              </ElCollapse>
            </div>
          ) : null}

          <TransformRuleDialog
            modelValue={ruleDialog.value}
            rule={editingRule.value}
            onUpdate:modelValue={(v: boolean) => {
              ruleDialog.value = v;
            }}
            onSaved={onRuleSaved}
          />
        </div>
      );
    };
  },
});
