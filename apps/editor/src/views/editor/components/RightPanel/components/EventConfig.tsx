import { computed, defineComponent, reactive, watch } from 'vue';
import { ElButton, ElInput, ElOption, ElOptionGroup, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { useEditorStore, usePageStore } from '@free-code/store';
import type { Action, EventType } from '@free-code/types';

const ACTION_TYPES = [
  { value: 'callApi', label: '调用接口' },
  { value: 'refresh', label: '刷新接口' },
  { value: 'message', label: '消息提示' },
];

const MSG_TYPES = ['success', 'info', 'error', 'warning'];

const box = css({ padding: '12px', display: 'flex', flexDirection: 'column', gap: '12px' });
const label = css({ fontSize: '12px', color: '#909399' });
const card = css({
  border: '1px solid var(--border-color)',
  borderRadius: '4px',
  padding: '10px',
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});
const cardTitle = css({ fontSize: '13px', fontWeight: 600 });
const actionRow = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  padding: '6px',
  background: 'var(--background-color)',
  borderRadius: '4px',
});
const row = css({ display: 'flex', alignItems: 'center', gap: '8px' });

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

export default defineComponent({
  setup() {
    const editorStore = useEditorStore();
    const pageStore = usePageStore();

    const selected = computed(() => editorStore.selectElementMap);
    const capEvents = computed<Array<{ value: string; name: string }>>(
      () => (selected.value?.events as Array<{ value: string; name: string }>) || [],
    );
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

    // callApi args 的可编辑键值行，key = `${eventName}:${index}`
    const argsRows = reactive<Record<string, Array<{ key: string; value: string; mode?: 'query' | 'body' }>>>({});

    const findBinding = (eventName: string): EventType | undefined =>
      (selected.value?.config?.events || []).find((e) => e.eventName === eventName);

    /** 所绑接口是否为非 GET（POST/PUT/DELETE）—— 决定是否显示参数归置选择 */
    const isNonGetApi = (apiId?: string | null): boolean => {
      if (!apiId) return false;
      const api = apis.value[apiId];
      return !!api && !/^get$/i.test((api as any)?.method || 'GET');
    };

    /** 参数默认归置：非 GET 接口 → body，否则 query */
    const defaultMode = (apiId?: string | null): 'query' | 'body' => (isNonGetApi(apiId) ? 'body' : 'query');

    const commit = () => {
      editorStore.isUpdateToolbar = !editorStore.isUpdateToolbar;
    };

    const ensureBinding = (eventName: string, labelName: string): EventType => {
      const cfg = selected.value!.config;
      if (!cfg.events) cfg.events = [];
      let b = cfg.events.find((e) => e.eventName === eventName);
      if (!b) {
        b = { nickName: labelName, eventName, actions: [] };
        cfg.events.push(b);
      }
      return b;
    };

    const addAction = (evt: { value: string; name: string }) => {
      const b = ensureBinding(evt.value, evt.name);
      b.actions.push({ type: 'callApi', params: { apiId: '' } });
      commit();
    };

    const removeAction = (evt: { value: string }, index: number) => {
      const cfg = selected.value?.config;
      if (!cfg?.events) return;
      const b = cfg.events.find((e) => e.eventName === evt.value);
      if (!b) return;
      b.actions.splice(index, 1);
      if (!b.actions.length) {
        const idx = cfg.events.indexOf(b);
        if (idx >= 0) cfg.events.splice(idx, 1);
      }
      commit();
    };

    const changeActionType = (evt: { value: string }, index: number, type: string) => {
      const b = findBinding(evt.value);
      if (!b) return;
      const a: Action = b.actions[index];
      a.type = type as Action['type'];
      if (type === 'message') a.params = { content: '', type: 'success' };
      else a.params = { apiId: a.params?.apiId || '' };
      // 清空本地参数行，避免类型切换后残留旧行
      argsRows[keyOf(evt.value, index)] = [];
      commit();
    };

    const setParams = (evt: { value: string }, index: number, patch: Record<string, any>) => {
      const b = findBinding(evt.value);
      if (!b) return;
      b.actions[index].params = { ...(b.actions[index].params || {}), ...patch };
      commit();
    };

    const keyOf = (eventName: string, index: number) => `${eventName}:${index}`;

    // 由可编辑键值行写回 action.params.args / argModes
    const commitArgs = (evt: { value: string }, index: number) => {
      const key = keyOf(evt.value, index);
      const b = findBinding(evt.value);
      if (!b) return;
      const args: Record<string, any> = {};
      const argModes: Record<string, 'query' | 'body'> = {};
      (argsRows[key] || []).forEach((r) => {
        if (!r.key.trim()) return;
        args[r.key.trim()] = parseArgValue(r.value);
        argModes[r.key.trim()] = r.mode || defaultMode(b.actions[index]?.params?.apiId);
      });
      b.actions[index].params = { ...(b.actions[index].params || {}), args, argModes };
      commit();
    };

    const addArg = (evt: { value: string }, index: number) => {
      const key = keyOf(evt.value, index);
      if (!argsRows[key]) argsRows[key] = [];
      const apiId = findBinding(evt.value)?.actions?.[index]?.params?.apiId;
      argsRows[key].push({ key: '', value: '', mode: defaultMode(apiId) });
      commitArgs(evt, index);
    };

    const removeArg = (evt: { value: string }, index: number, rowIndex: number) => {
      const key = keyOf(evt.value, index);
      argsRows[key]?.splice(rowIndex, 1);
      commitArgs(evt, index);
    };

    // 选中变化时，初始化 argsRows（从已有 callApi 动作读取 args）
    watch(
      () => editorStore.selectedElement?.id,
      () => {
        Object.keys(argsRows).forEach((k) => delete argsRows[k]);
        (selected.value?.config?.events || []).forEach((b) => {
          b.actions.forEach((a, i) => {
            if (a.type === 'callApi') {
              const modes: Record<string, string> = a.params?.argModes || {};
              argsRows[keyOf(b.eventName, i)] = Object.entries(a.params?.args || {}).map(([k, v]) => ({
                key: k,
                value: stringifyArg(v),
                mode: (modes[k] as 'query' | 'body') || defaultMode(a.params?.apiId),
              }));
            }
          });
        });
      },
      { immediate: true },
    );

    // 「选择变量」下拉：从绑定文本推导当前选中项做回显，选中即回调 expr
    const renderBindingSelect = (text: string, onPick: (expr: string) => void) => {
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
          size="small"
          style={{ width: '120px' }}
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

    return () => {
      if (!selected.value) {
        return (
          <div class={box}>
            <div class={label}>请先选中一个组件</div>
          </div>
        );
      }
      if (!capEvents.value.length) {
        return (
          <div class={box}>
            <div class={label}>该组件无可配置事件</div>
          </div>
        );
      }
      return (
        <div class={box}>
          {capEvents.value.map((evt) => {
            const binding = findBinding(evt.value);
            const actions = binding?.actions || [];
            return (
              <div key={evt.value} class={card}>
                <div class={cardTitle}>{evt.name}</div>
                {actions.map((a, i) => {
                  const key = keyOf(evt.value, i);
                  const p = a.params || {};
                  return (
                    <div key={i} class={actionRow}>
                      <ElSelect modelValue={a.type} onUpdate:modelValue={(v: string) => changeActionType(evt, i, v)}>
                        {ACTION_TYPES.map((t) => (
                          <ElOption key={t.value} label={t.label} value={t.value} />
                        ))}
                      </ElSelect>

                      {(a.type === 'callApi' || a.type === 'refresh') && (
                        <ElSelect
                          modelValue={p.apiId || ''}
                          onUpdate:modelValue={(v: string) => setParams(evt, i, { apiId: v })}
                          placeholder="选择数据源"
                          clearable
                        >
                          {Object.entries(apis.value).map(([id, api]) => (
                            <ElOption key={id} label={api.name || id} value={id} />
                          ))}
                        </ElSelect>
                      )}

                      {a.type === 'callApi' && (
                        <div class={row}>
                          <div class={label}>请求参数</div>
                          <ElButton size="small" onClick={() => addArg(evt, i)}>
                            添加参数
                          </ElButton>
                        </div>
                      )}
                      {a.type === 'callApi' &&
                        (argsRows[key] || []).map((r, ri) => (
                          <div key={ri} class={row}>
                            <ElInput
                              modelValue={r.key}
                              onUpdate:modelValue={(v: string) => (r.key = v)}
                              onBlur={() => commitArgs(evt, i)}
                              placeholder="参数名"
                              size="small"
                              style={{ width: '100px' }}
                            />
                            <ElInput
                              modelValue={r.value}
                              onUpdate:modelValue={(v: string) => (r.value = v)}
                              onBlur={() => commitArgs(evt, i)}
                              placeholder="值（可填 {{ vars.xxx }}）"
                              size="small"
                              style={{ flex: '1' }}
                            />
                            {isNonGetApi(p.apiId) && (
                              <ElSelect
                                modelValue={r.mode || 'body'}
                                onUpdate:modelValue={(v: string) => {
                                  r.mode = v as 'query' | 'body';
                                  commitArgs(evt, i);
                                }}
                                size="small"
                                style={{ width: '72px' }}
                              >
                                <ElOption label="query" value="query" />
                                <ElOption label="body" value="body" />
                              </ElSelect>
                            )}
                            {renderBindingSelect(r.value, (expr) => {
                              r.value = expr;
                              commitArgs(evt, i);
                            })}
                            <ElButton size="small" type="danger" onClick={() => removeArg(evt, i, ri)}>
                              删除
                            </ElButton>
                          </div>
                        ))}

                      {a.type === 'message' && (
                        <div class={row}>
                          <ElSelect
                            modelValue={p.type || 'success'}
                            onUpdate:modelValue={(v: string) => setParams(evt, i, { type: v })}
                            style={{ width: '110px' }}
                          >
                            {MSG_TYPES.map((t) => (
                              <ElOption key={t} label={t} value={t} />
                            ))}
                          </ElSelect>
                          <ElInput
                            modelValue={p.content || ''}
                            onUpdate:modelValue={(v: string) => setParams(evt, i, { content: v })}
                            placeholder="提示内容"
                            style={{ flex: '1' }}
                          />
                          {renderBindingSelect(p.content || '', (expr) =>
                            setParams(evt, i, { content: `${p.content || ''}${expr}` }),
                          )}
                        </div>
                      )}

                      <div class={row}>
                        <ElButton size="small" type="danger" onClick={() => removeAction(evt, i)}>
                          删除动作
                        </ElButton>
                      </div>
                    </div>
                  );
                })}
                <ElButton size="small" onClick={() => addAction(evt)}>
                  添加动作
                </ElButton>
              </div>
            );
          })}
        </div>
      );
    };
  },
});
