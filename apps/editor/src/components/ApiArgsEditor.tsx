import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElCheckbox, ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { Button } from '@free-code/ui';
import { usePageStore } from '@free-code/store';
import type { ApiArgMode, ApiArgs } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';

/** 参数行草稿：参数名留空 = 展开对象 */
export interface ApiArgRow {
  key: string;
  value: string;
  mode: ApiArgMode;
}

/** 绑定候选：变量/表单字段/数据源，插入生成 {{ ... }} 表达式 */
interface BindingCandidate {
  label: string;
  expr: string;
  group: string;
}

const argsBox = 'flex flex-col gap-2 bg-background rounded';
const row = 'flex items-center gap-2';
/** 多选态行：整行可点击勾选 */
const checkRow = 'cursor-pointer';
/** 多选工具栏（全选 / 已选 N / 多选入口） */
const argsToolbar = 'flex items-center gap-2 h-8';
/** 参数区底部说明（参数名留空 = 展开对象） */
const argsHint = 'text-[12px] text-foreground-secondary leading-[1.6]';

/** 请求方法 → 参数默认归置通道（GET→query，其余→body） */
export function apiArgDefaultMode(method?: string): ApiArgMode {
  return /^get$/i.test(method || 'GET') ? 'query' : 'body';
}

/** 参数值字符串 → JS 值（数字/布尔/null/JSON 对象/数组自动转换，{{ }} 表达式原样保留） */
const parseArgValue = (value: string): any => {
  const trimmed = (value || '').trim();
  if (!trimmed) return '';
  if (trimmed.includes('{{')) return value;
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (trimmed === 'null') return null;
  if (trimmed !== '' && !Number.isNaN(Number(trimmed))) return Number(trimmed);
  if ((trimmed.startsWith('{') && trimmed.endsWith('}')) || (trimmed.startsWith('[') && trimmed.endsWith(']'))) {
    try {
      return JSON.parse(trimmed);
    } catch {
      return value;
    }
  }
  return value;
};

/** JS 值 → 参数值字符串（供编辑回显） */
const stringifyArg = (value: any): string => {
  if (typeof value === 'string') return value;
  if (value === null || value === undefined) return '';
  if (typeof value === 'object') return JSON.stringify(value);
  return String(value);
};

/** 取文本中最后一个出现的绑定表达式（用于「选择变量」下拉回显），无则返回空串 */
const findPickedExpr = (text: string, candidates: BindingCandidate[]): string => {
  const searchText = text || '';
  let picked = '';
  let bestIndex = -1;
  candidates.forEach((candidate) => {
    const index = searchText.indexOf(candidate.expr);
    if (index >= 0 && index > bestIndex) {
      bestIndex = index;
      picked = candidate.expr;
    }
  });
  return picked;
};

/**
 * 变量引用表达式：路径段是标识符用点号（searchParams.name），
 * 其余（中文/空格/特殊字符等）用括号下标，避免 vars.2 被解析成 0.2。
 * 与 `@free-code/ui/interceptor` 的 varExpr 同规则，但这里支持对象变量路径，故单独实现。
 */
const varExpr = (name: string) =>
  `{{ vars${name
    .split('.')
    .map((segment) => (/^[A-Za-z_$][\w$]*$/.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`))
    .join('')} }}`;

/** 遍历元素树（含 slots），收集所有表单项的 formItem.name */
const collectFormFields = (elements: any[], elementsMap: Record<string, any>): Set<string> => {
  const names = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((element) => {
      const name = elementsMap[element.id]?.config?.props?.formItem?.name;
      if (name) names.add(name);
      if (element.elements?.length) walk(element.elements);
      element.slots?.forEach((slot: any) => slot.elements?.length && walk(slot.elements));
    });
  };
  walk(elements);
  return names;
};

/** ApiArgs → 编辑器行（事件动作回填 / 自动加载参数回填共用） */
export function apiArgsToRows(params?: ApiArgs | null, defaultMode: ApiArgMode = 'query'): ApiArgRow[] {
  const rows: ApiArgRow[] = [];
  const modes = params?.argModes || {};
  Object.entries(params?.args || {}).forEach(([key, value]) => {
    rows.push({ key, value: stringifyArg(value), mode: (modes[key] as ApiArgMode) || defaultMode });
  });
  (params?.spreadArgs || []).forEach((spreadArg) => {
    rows.push({
      key: '',
      value: stringifyArg(spreadArg?.value),
      mode: spreadArg?.mode || defaultMode,
    });
  });
  return rows;
}

/** 编辑器行 → ApiArgs（事件动作保存 / 自动加载参数保存共用） */
export function rowsToApiArgs(rows: ApiArgRow[], defaultMode: ApiArgMode = 'query'): ApiArgs {
  const args: Record<string, any> = {};
  const argModes: Record<string, ApiArgMode> = {};
  const spreadArgs: Array<{ value: any; mode?: ApiArgMode }> = [];
  (rows || []).forEach((argRow) => {
    const key = (argRow.key || '').trim();
    // 参数名留空 = 展开对象：值在运行期求值后，每个字段成为一个请求参数
    if (!key) {
      if (!(argRow.value || '').trim()) return;
      spreadArgs.push({ value: parseArgValue(argRow.value), mode: argRow.mode || defaultMode });
      return;
    }
    args[key] = parseArgValue(argRow.value);
    argModes[key] = argRow.mode || defaultMode;
  });
  const result: ApiArgs = { args, argModes };
  if (spreadArgs.length) result.spreadArgs = spreadArgs;
  return result;
}

/** 是否配置了任何动态参数（显式参数或展开对象；只有 argModes 不算） */
export function hasApiArgs(params?: ApiArgs | null): boolean {
  if (!params) return false;
  return Object.keys(params.args || {}).length > 0 || (params.spreadArgs?.length || 0) > 0;
}

/**
 * 接口动态参数行编辑器（事件动作「调用接口」与自动加载参数共用）。
 *
 * - 参数名留空 = 展开对象；值为普通对象时每个字段成为一个请求参数
 * - 值可填 `{{ vars.xxx }}` / `{{ apis.xxx.data }}` 等表达式，运行期求值
 * - 非 GET 请求才显示 query/body 归置下拉，缺省归置按 method 推断
 * - 多选删除与 TransformRuleDialog / PageVar 同模式：删除按钮不常驻
 */
export default defineComponent({
  name: 'ApiArgsEditor',
  props: {
    modelValue: { type: Array as PropType<ApiArgRow[]>, default: () => [] },
    /** 当前接口请求方法：决定是否显示 query/body 归置、缺省归置通道 */
    method: { type: String, default: 'GET' },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const rows = ref<ApiArgRow[]>([]);
    // 受控：本地镜像父级数组，任何编辑都通过 emit 回传新数组（子组件不直接改 prop）
    watch(
      () => props.modelValue,
      (value) => {
        rows.value = (value || []).map((argRow) => ({ ...argRow }));
      },
      { immediate: true, deep: true },
    );

    const defaultMode = computed(() => apiArgDefaultMode(props.method));
    /** 非 GET 才需要让用户选择 query/body（GET 只有 query，body 无意义） */
    const showMode = computed(() => defaultMode.value === 'body');

    const commit = (next: ApiArgRow[]) => {
      rows.value = next;
      emit(
        'update:modelValue',
        next.map((argRow) => ({ ...argRow })),
      );
    };

    const patchRow = (index: number, patch: Partial<ApiArgRow>) => {
      commit(rows.value.map((argRow, rowIndex) => (rowIndex === index ? { ...argRow, ...patch } : argRow)));
    };

    // 变量/表单字段/数据源 候选
    const bindingCandidates = computed<BindingCandidate[]>(() => {
      const list: BindingCandidate[] = [];
      const varNames = new Set<string>();
      (pageStore.variables || []).forEach((variable) => {
        varNames.add(variable.name);
        // 对象类型标注出来：这类变量可以「参数名留空」整包展开成多个请求参数
        const isObjectType = variable.type === 'object';
        list.push({
          label: isObjectType ? `${variable.name}（对象）` : variable.name,
          expr: varExpr(variable.name),
          group: '全局变量',
        });
      });
      collectFormFields(pageStore.elements, pageStore.elementsMap).forEach((name) => {
        if (varNames.has(name)) return;
        varNames.add(name);
        list.push({ label: name, expr: varExpr(name), group: '表单字段' });
      });
      Object.keys(pageStore.apis || {}).forEach((id) => {
        list.push({ label: id, expr: `{{ apis.${id}.data }}`, group: '数据源' });
      });
      return list;
    });

    // ===== 多选删除（与 TransformRuleDialog / PageVar 同模式）=====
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
    const isAllChecked = () => rows.value.length > 0 && rows.value.every((_, index) => !!checked[index]);
    const toggleAll = (value: boolean) => {
      rows.value.forEach((_, index) => (checked[index] = value));
    };
    /** 批量删除勾选参数（带二次确认），删除后退出多选 */
    const removeSelectedArgs = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 条请求参数吗？删除后不可恢复。`);
      if (!ok) return;
      commit(rows.value.filter((_, index) => !checked[index]));
      cancelMulti();
    };

    const addArg = () => commit([...rows.value, { key: '', value: '', mode: defaultMode.value }]);
    const setArgMode = (rowIndex: number, mode: ApiArgMode) => patchRow(rowIndex, { mode });

    // 「选择变量」下拉：从绑定文本推导当前选中项做回显，选中即回调 expr
    const renderBindingSelect = (text: string, onPick: (expr: string) => void, disabled = false) => {
      const candidates = bindingCandidates.value;
      const picked = findPickedExpr(text, candidates);
      const groups: Record<string, BindingCandidate[]> = {};
      candidates.forEach((candidate) => {
        (groups[candidate.group] = groups[candidate.group] || []).push(candidate);
      });
      return (
        <ElSelect
          modelValue={picked}
          onUpdate:modelValue={(value: string) => {
            if (value) onPick(value);
          }}
          placeholder="选择变量"
          clearable
          disabled={disabled}
          style={{ flex: '1', minWidth: '110px', maxWidth: '180px' }}
        >
          {Object.entries(groups).map(([group, items]) => (
            <ElOptionGroup key={group} label={group}>
              {items.map((candidate) => (
                <ElOption key={candidate.expr} label={candidate.label} value={candidate.expr} />
              ))}
            </ElOptionGroup>
          ))}
        </ElSelect>
      );
    };

    return () => {
      const disabled = props.readonly || multiMode.value;
      return (
        <div class={argsBox}>
          <div class={argsToolbar}>
            <Button onClick={addArg} disabled={props.readonly}>
              + 添加参数
            </Button>
            {rows.value.length > 0 && !props.readonly ? (
              multiMode.value ? (
                <>
                  <ElCheckbox
                    modelValue={isAllChecked()}
                    indeterminate={selectedCount() > 0 && !isAllChecked()}
                    onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
                  >
                    全选
                  </ElCheckbox>
                  <span style={{ fontSize: '12px', color: 'var(--foreground-color-secondary)' }}>
                    已选 {selectedCount()}
                  </span>
                  <div style={{ marginLeft: 'auto' }}>
                    <Button type="danger" plain disabled={selectedCount() === 0} onClick={removeSelectedArgs}>
                      删除选中
                    </Button>
                    <Button onClick={cancelMulti}>取消</Button>
                  </div>
                </>
              ) : (
                <Button size="small" text type="primary" class={argsToolbar} onClick={toggleMulti}>
                  多选
                </Button>
              )
            ) : null}
          </div>
          {rows.value.map((argRow, rowIndex) => (
            <div
              key={rowIndex}
              class={multiMode.value ? `${row} ${checkRow}` : row}
              onClick={multiMode.value ? () => toggleCheck(rowIndex) : undefined}
            >
              {multiMode.value ? (
                // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
                <ElCheckbox modelValue={isChecked(rowIndex)} style={{ pointerEvents: 'none' }} />
              ) : null}
              <ElInput
                modelValue={argRow.key}
                onUpdate:modelValue={(value: string) => patchRow(rowIndex, { key: value })}
                placeholder="参数名（留空=展开对象）"
                disabled={disabled}
                style={{ flex: '1', minWidth: '80px' }}
              />
              {renderBindingSelect(argRow.value, (expr) => patchRow(rowIndex, { value: expr }), disabled)}
              <ElInput
                modelValue={argRow.value}
                onUpdate:modelValue={(value: string) => patchRow(rowIndex, { value })}
                placeholder="值（可填 {{ vars.xxx }}）"
                disabled={disabled}
                style={{ flex: '2', minWidth: '120px' }}
              />
              {showMode.value && (
                <ElSelect
                  modelValue={argRow.mode || 'body'}
                  onUpdate:modelValue={(value: ApiArgMode) => setArgMode(rowIndex, value)}
                  disabled={disabled}
                  style={{ flexShrink: '0', width: '86px' }}
                >
                  <ElOption label="query" value="query" />
                  <ElOption label="body" value="body" />
                </ElSelect>
              )}
            </div>
          ))}
          {rows.value.length ? (
            <div class={argsHint}>
              参数名留空 = 把所选对象变量的每个字段展开为请求参数；与显式参数同名时显式参数优先。
            </div>
          ) : null}
        </div>
      );
    };
  },
});
