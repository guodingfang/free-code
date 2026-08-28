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

/** 绑定候选：变量/表单字段/数据源，插入生成 {{ ... }} 表达式 */
interface BindingCandidate {
  label: string;
  expr: string;
  group: string;
}

/** 参数值字符串 → JS 值（数字/布尔/null/JSON 对象/数组自动转换，{{ }} 表达式原样保留） */
const parseArgValue = (s: string): any => {
  const t = (s || '').trim();
  if (!t) return '';
  if (t.includes('{{')) return s;
  if (t === 'true') return true;
  if (t === 'false') return false;
  if (t === 'null') return null;
  if (t !== '' && !Number.isNaN(Number(t))) return Number(t);
  if ((t.startsWith('{') && t.endsWith('}')) || (t.startsWith('[') && t.endsWith(']'))) {
    try {
      return JSON.parse(t);
    } catch {
      return s;
    }
  }
  return s;
};

/** JS 值 → 参数值字符串（供编辑回显） */
const stringifyArg = (v: any): string => {
  if (typeof v === 'string') return v;
  if (v === null || v === undefined) return '';
  if (typeof v === 'object') return JSON.stringify(v);
  return String(v);
};

/** 取文本中最后一个出现的绑定表达式（用于「选择变量」下拉回显），无则返回空串 */
const findPickedExpr = (text: string, candidates: BindingCandidate[]): string => {
  const t = text || '';
  let picked = '';
  let bestIdx = -1;
  candidates.forEach((c) => {
    const idx = t.indexOf(c.expr);
    if (idx >= 0 && idx > bestIdx) {
      bestIdx = idx;
      picked = c.expr;
    }
  });
  return picked;
};

/** 变量引用表达式：纯字母数字下划线用点号，其余（中文/空格/特殊字符等）用括号下标，避免 vars.2 被解析成 0.2 */
const varExpr = (name: string) =>
  /^[A-Za-z0-9_$]+$/.test(name) ? `{{ vars.${name} }}` : `{{ vars[${JSON.stringify(name)}] }}`;

/** 遍历元素树（含 slots），收集所有表单项的 formItem.name */
const collectFormFields = (elements: any[], elementsMap: Record<string, any>): Set<string> => {
  const names = new Set<string>();
  const walk = (list: any[]) => {
    list.forEach((el) => {
      const name = elementsMap[el.id]?.config?.props?.formItem?.name;
      if (name) names.add(name);
      if (el.elements?.length) walk(el.elements);
      el.slots?.forEach((s: any) => s.elements?.length && walk(s.elements));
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
      (pageStore.variables || []).forEach((v) => {
        varNames.add(v.name);
        list.push({ label: v.name, expr: varExpr(v.name), group: '全局变量' });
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
      Object.keys(checked).forEach((k) => delete checked[Number(k)]);
    };
    const toggleMulti = () => {
      multiMode.value = !multiMode.value;
      if (!multiMode.value) clearChecked();
    };
    const cancelMulti = () => {
      multiMode.value = false;
      clearChecked();
    };
    const isChecked = (i: number) => !!checked[i];
    const toggleCheck = (i: number) => (checked[i] = !checked[i]);
    const selectedCount = () => Object.values(checked).filter(Boolean).length;
    const isAllChecked = () => argsRows.length > 0 && argsRows.every((_, i) => !!checked[i]);
    const toggleAll = (v: boolean) => {
      argsRows.forEach((_, i) => (checked[i] = v));
    };
    /** 批量删除勾选参数（带二次确认），删除后退出多选 */
    const removeSelectedArgs = async () => {
      const count = selectedCount();
      if (!count) return;
      const ok = await confirmDelete(`确定删除选中的 ${count} 条请求参数吗？删除后不可恢复。`);
      if (!ok) return;
      for (let i = argsRows.length - 1; i >= 0; i--) {
        if (checked[i]) argsRows.splice(i, 1);
      }
      cancelMulti();
    };

    /** 打开/切换动作时，从 action.params 回填本地草稿 */
    const initForm = () => {
      cancelMulti(); // 打开时重置多选态，避免上次残留的勾选错位
      const a = props.action;
      const p = a?.params || {};
      form.type = a?.type || 'callApi';
      form.apiId = p.apiId || '';
      form.content = p.content || '';
      form.msgType = p.type || 'success';
      const modes: Record<string, string> = p.argModes || {};
      argsRows.length = 0;
      Object.entries(p.args || {}).forEach(([k, v]) => {
        argsRows.push({ key: k, value: stringifyArg(v), mode: (modes[k] as 'query' | 'body') || defaultMode(p.apiId) });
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
            options: MSG_TYPES.map((t) => ({ value: t, label: t })),
          },
          { value: 'content', label: '提示内容', type: 'input' },
        );
      }
      return list;
    });

    const addArg = () => argsRows.push({ key: '', value: '', mode: defaultMode(form.apiId) });
    const setArgMode = (ri: number, mode: string) => {
      argsRows[ri].mode = mode as 'query' | 'body';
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
          argsRows.forEach((r) => {
            if (!r.key.trim()) return;
            args[r.key.trim()] = parseArgValue(r.value);
            argModes[r.key.trim()] = r.mode || defaultMode(form.apiId);
          });
          params.args = args;
          params.argModes = argModes;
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
      candidates.forEach((c) => {
        (groups[c.group] = groups[c.group] || []).push(c);
      });
      return (
        <ElSelect
          modelValue={picked}
          onUpdate:modelValue={(v: string) => {
            if (v) onPick(v);
          }}
          placeholder="选择变量"
          clearable
          disabled={disabled}
          style={{ flex: '1', minWidth: '110px', maxWidth: '180px' }}
        >
          {Object.entries(groups).map(([group, items]) => (
            <ElOptionGroup key={group} label={group}>
              {items.map((c) => (
                <ElOption key={c.expr} label={c.label} value={c.expr} />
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
                  onUpdate:modelValue={(v: CheckboxValueType) => toggleAll(v === true)}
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
        {argsRows.map((r, ri) => (
          <div
            key={ri}
            class={multiMode.value ? `${row} ${checkRow}` : row}
            onClick={multiMode.value ? () => toggleCheck(ri) : undefined}
          >
            {multiMode.value ? (
              // pointer-events:none 让点击穿透到行（行 onClick 负责勾选），避免 checkbox 自带事件与行事件双触发
              <ElCheckbox modelValue={isChecked(ri)} style={{ pointerEvents: 'none' }} />
            ) : null}
            <ElInput
              modelValue={r.key}
              onUpdate:modelValue={(v: string) => (r.key = v)}
              placeholder="参数名"
              disabled={multiMode.value}
              style={{ flex: '1', minWidth: '80px' }}
            />
            {renderBindingSelect(
              r.value,
              (expr) => {
                r.value = expr;
              },
              multiMode.value,
            )}
            <ElInput
              modelValue={r.value}
              onUpdate:modelValue={(v: string) => (r.value = v)}
              placeholder="值（可填 {{ vars.xxx }}）"
              disabled={multiMode.value}
              style={{ flex: '2', minWidth: '120px' }}
            />
            {isNonGetApi(form.apiId) && (
              <ElSelect
                modelValue={r.mode || 'body'}
                onUpdate:modelValue={(v: string) => setArgMode(ri, v)}
                disabled={multiMode.value}
                style={{ flexShrink: '0', width: '86px' }}
              >
                <ElOption label="query" value="query" />
                <ElOption label="body" value="body" />
              </ElSelect>
            )}
          </div>
        ))}
      </div>
    );

    return () => (
      <Dialog
        modelValue={props.modelValue}
        onUpdate:modelValue={(v: boolean) => emit('update:modelValue', v)}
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
