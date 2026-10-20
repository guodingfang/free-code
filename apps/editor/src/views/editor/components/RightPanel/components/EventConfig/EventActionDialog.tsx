import { computed, defineComponent, reactive, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElCheckbox, ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import type { CheckboxValueType } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { Dialog } from '@free-code/ui';
import { FormList } from '@free-code/ui/Form';
import type { FormSchemaItem } from '@free-code/ui/Form';
import { usePageStore } from '@free-code/store';
import type { Action } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';

const ACTION_TYPES = [
  { value: 'callApi', label: '调用接口' },
  { value: 'refresh', label: '刷新接口' },
  { value: 'message', label: '消息提示' },
];

const MSG_TYPES = ['success', 'info', 'error', 'warning'];

const argsBox = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
const row = css({ display: 'flex', alignItems: 'center', gap: '8px' });
/** 多选态行：整行可点击勾选 */
const checkRow = css({ cursor: 'pointer' });
/** 多选工具栏（全选 / 已选 N / 多选入口） */
const argsToolbar = css({ display: 'flex', alignItems: 'center', gap: '8px', height: '32px' });
/** 参数区底部说明（参数名留空 = 展开对象） */
const argsHint = css({ fontSize: '12px', color: '#909399', lineHeight: 1.6 });

/** 绑定候选：变量/表单字段/数据源，插入生成 {{ ... }} 表达式 */
interface BindingCandidate {
  label: string;
  expr: string;
  group: string;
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

/** 变量引用表达式：路径段是标识符用点号（searchParams.name），其余（中文/空格/特殊字符等）用括号下标，避免 vars.2 被解析成 0.2 */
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

/**
 * 事件动作编辑弹框：单个动作的 type/apiId/args(message 的 type/content) 编辑。
 * - modelValue 控制显隐；action 仅用于打开时初始化本地草稿，取消不落库
 * - 表单由 FormList（schema 驱动，随 type 动态变化）+ Dialog 封装
 * - 动态 args 行用 FormList 具名插槽 slots.args 渲染（含 query/body 归置、变量绑定）
 * - 保存重建 params 并通过 saved 事件回传父组件（由父组件写回 config.events）
 */
export default defineComponent({
  name: 'EventActionDialog',
  props: {
    modelValue: { type: Boolean, default: false },
    eventName: { type: String, default: '' },
    action: { type: Object as PropType<Action | null>, default: null },
  },
  emits: ['update:modelValue', 'saved'],
  setup(props, { emit }) {
    const pageStore = usePageStore();
    const apis = computed(() => pageStore.apis || {});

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
      Object.keys(apis.value).forEach((id) => {
        list.push({ label: id, expr: `{{ apis.${id}.data }}`, group: '数据源' });
      });
      return list;
    });

    /** 所绑接口是否为非 GET（POST/PUT/DELETE）—— 决定是否显示参数归置选择 */
    const isNonGetApi = (apiId?: string | null): boolean => {
      if (!apiId) return false;
      const api = apis.value[apiId];
      return !!api && !/^get$/i.test((api as any)?.method || 'GET');
    };

    /** 参数默认归置：非 GET 接口 → body，否则 query */
    const defaultMode = (apiId?: string | null): 'query' | 'body' => (isNonGetApi(apiId) ? 'body' : 'query');

    // 本地编辑表单（与 action 隔离，取消不落库）
    const form = reactive<{ type: string; apiId: string; content: string; msgType: string }>({
      type: 'callApi',
      apiId: '',
      content: '',
      msgType: 'success',
    });
    const argsRows = reactive<Array<{ key: string; value: string; mode: 'query' | 'body' }>>([]);

    // ===== 请求参数多选删除（与 TransformRuleDialog / PageVar 同模式：删除按钮不常驻，「多选」进入勾选态）=====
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
    const isAllChecked = () => argsRows.length > 0 && argsRows.every((_, index) => !!checked[index]);
    const toggleAll = (value: boolean) => {
      argsRows.forEach((_, index) => (checked[index] = value));
    };
    /** 批量删除勾选参数（带二次确认），删除后退出多选 */
    const removeSelectedArgs = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 条请求参数吗？删除后不可恢复。`);
      if (!ok) return;
      for (let index = argsRows.length - 1; index >= 0; index--) {
        if (checked[index]) argsRows.splice(index, 1);
      }
      cancelMulti();
    };

    /** 打开/切换动作时，从 action.params 回填本地草稿 */
    const initForm = () => {
      cancelMulti(); // 打开时重置多选态，避免上次残留的勾选错位
      const action = props.action;
      const params = action?.params || {};
      form.type = action?.type || 'callApi';
      form.apiId = params.apiId || '';
      form.content = params.content || '';
      form.msgType = params.type || 'success';
      const modes: Record<string, string> = params.argModes || {};
      argsRows.length = 0;
      Object.entries(params.args || {}).forEach(([key, value]) => {
        argsRows.push({
          key,
          value: stringifyArg(value),
          mode: (modes[key] as 'query' | 'body') || defaultMode(params.apiId),
        });
      });
      // 「展开对象」参数回显：key 留空，值保留表达式原文（运行时才求值展开）
      (params.spreadArgs || []).forEach((spreadArg: any) => {
        argsRows.push({
          key: '',
          value: stringifyArg(spreadArg?.value),
          mode: (spreadArg?.mode as 'query' | 'body') || defaultMode(params.apiId),
        });
      });
    };

    watch(
      () => [props.modelValue, props.action],
      () => {
        // 打开即初始化本地草稿；新增动作（action 为 null）得到空表单，取消不落库
        if (props.modelValue) initForm();
      },
      { immediate: true },
    );

    const apiOptions = computed(() =>
      Object.keys(apis.value).map((id) => ({ value: id, label: (apis.value[id] as any)?.name || id })),
    );

    /** 按动作类型动态生成表单 Schema（args 字段只声明 label，用具名插槽覆盖） */
    const schema = computed<FormSchemaItem[]>(() => {
      const list: FormSchemaItem[] = [{ value: 'type', label: '动作类型', type: 'select', options: ACTION_TYPES }];
      if (form.type === 'callApi' || form.type === 'refresh') {
        list.push({
          value: 'apiId',
          label: '数据源',
          type: 'select',
          options: apiOptions.value,
          props: { clearable: true },
        });
      }
      if (form.type === 'callApi') list.push({ value: 'args', label: '请求参数' });
      if (form.type === 'message') {
        list.push(
          {
            value: 'msgType',
            label: '提示类型',
            type: 'select',
            options: MSG_TYPES.map((type) => ({ value: type, label: type })),
          },
          { value: 'content', label: '提示内容', type: 'input' },
        );
      }
      return list;
    });

    const addArg = () => argsRows.push({ key: '', value: '', mode: defaultMode(form.apiId) });
    const setArgMode = (rowIndex: number, mode: string) => {
      argsRows[rowIndex].mode = mode as 'query' | 'body';
    };

    const handleSave = () => {
      let params: Record<string, any>;
      if (form.type === 'message') {
        params = { content: form.content, type: form.msgType || 'success' };
      } else {
        params = { apiId: form.apiId };
        if (form.type === 'callApi') {
          const args: Record<string, any> = {};
          const argModes: Record<string, 'query' | 'body'> = {};
          const spreadArgs: Array<{ value: any; mode?: 'query' | 'body' }> = [];
          argsRows.forEach((argRow) => {
            const key = argRow.key.trim();
            // 参数名留空 = 展开对象：值在运行期求值后，每个字段成为一个请求参数
            if (!key) {
              if (!argRow.value.trim()) return;
              spreadArgs.push({ value: parseArgValue(argRow.value), mode: argRow.mode || defaultMode(form.apiId) });
              return;
            }
            args[key] = parseArgValue(argRow.value);
            argModes[key] = argRow.mode || defaultMode(form.apiId);
          });
          params.args = args;
          params.argModes = argModes;
          if (spreadArgs.length) params.spreadArgs = spreadArgs;
        }
      }
      emit('saved', { type: form.type, params });
      emit('update:modelValue', false);
    };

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

    /** 动态 args 编辑器（FormList 具名插槽）：多选删除，与 TransformRuleDialog 同模式 */
    const renderArgs = () => (
      <div class={argsBox}>
        <div class={argsToolbar}>
          <ElButton onClick={addArg}>+ 添加参数</ElButton>
          {argsRows.length > 0 ? (
            multiMode.value ? (
              <>
                <ElCheckbox
                  modelValue={isAllChecked()}
                  indeterminate={selectedCount() > 0 && !isAllChecked()}
                  onUpdate:modelValue={(value: CheckboxValueType) => toggleAll(value === true)}
                >
                  全选
                </ElCheckbox>
                <span style={{ fontSize: '12px', color: '#909399' }}>已选 {selectedCount()}</span>
                <div style={{ marginLeft: 'auto' }}>
                  <ElButton type="danger" plain disabled={selectedCount() === 0} onClick={removeSelectedArgs}>
                    删除选中
                  </ElButton>
                  <ElButton onClick={cancelMulti}>取消</ElButton>
                </div>
              </>
            ) : (
              <ElButton size="small" text type="primary" class={argsToolbar} onClick={toggleMulti}>
                多选
              </ElButton>
            )
          ) : null}
        </div>
        {argsRows.map((argRow, rowIndex) => (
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
              onUpdate:modelValue={(value: string) => (argRow.key = value)}
              placeholder="参数名（留空=展开对象）"
              disabled={multiMode.value}
              style={{ flex: '1', minWidth: '80px' }}
            />
            {renderBindingSelect(
              argRow.value,
              (expr) => {
                argRow.value = expr;
              },
              multiMode.value,
            )}
            <ElInput
              modelValue={argRow.value}
              onUpdate:modelValue={(value: string) => (argRow.value = value)}
              placeholder="值（可填 {{ vars.xxx }}）"
              disabled={multiMode.value}
              style={{ flex: '2', minWidth: '120px' }}
            />
            {isNonGetApi(form.apiId) && (
              <ElSelect
                modelValue={argRow.mode || 'body'}
                onUpdate:modelValue={(value: string) => setArgMode(rowIndex, value)}
                disabled={multiMode.value}
                style={{ flexShrink: '0', width: '86px' }}
              >
                <ElOption label="query" value="query" />
                <ElOption label="body" value="body" />
              </ElSelect>
            )}
          </div>
        ))}
        {argsRows.length ? (
          <div class={argsHint}>
            参数名留空 = 把所选对象变量的每个字段展开为请求参数；与显式参数同名时显式参数优先。
          </div>
        ) : null}
      </div>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(value: boolean) => emit('update:modelValue', value)}
        title={props.eventName ? `编辑动作 · ${props.eventName}` : '编辑动作'}
        width="640px"
        align-center
        v-slots={{
          default: () => <FormList modelValue={form} schema={schema.value} v-slots={{ args: () => renderArgs() }} />,
          footer: () => (
            <div class={css(cs.flex, cs.jc_fe, cs.gap_x2)}>
              <ElButton onClick={() => emit('update:modelValue', false)}>取消</ElButton>
              <ElButton type="primary" onClick={handleSave}>
                保存
              </ElButton>
            </div>
          ),
        }}
      />
    );
  },
});
