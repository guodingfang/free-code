import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import { ElButton, ElCheckbox, ElIcon, ElInput, ElOption, ElPopover, ElSelect, ElSwitch } from 'element-plus';
import { ArrowDown, ArrowUp, CaretBottom, CaretRight, Delete, Plus } from '@element-plus/icons-vue';
import { css, cx } from '@emotion/css';
import type { ApiContract, ContractField, ContractParam } from '@free-code/types';

/**
 * 契约编辑器（递归字段树 + 请求参数表）—— @free-code/ui 展示层，无业务副作用。
 * modelValue 为 ApiContract；内部可编辑副本，结构化变更后整体 emit（推断按钮由调用方驱动）。
 * origin 徽标：consumed(消费) sample(样例) manual(手工) stale(失效→页面已不使用，灰显)。
 */

const FIELD_TYPES: ContractField['type'][] = ['string', 'number', 'integer', 'boolean', 'object', 'array'];
const PARAM_INS: ContractParam['in'][] = ['query', 'path', 'header'];
const PARAM_TYPES: ContractParam['type'][] = ['string', 'number', 'integer', 'boolean'];

const ORIGIN_META: Record<string, { label: string; color: string; bg: string }> = {
  consumed: { label: '消费', color: '#409eff', bg: 'rgba(64,158,255,.12)' },
  sample: { label: '样例', color: '#909399', bg: 'rgba(144,147,153,.14)' },
  manual: { label: '手工', color: '#e6a23c', bg: 'rgba(230,162,60,.14)' },
  stale: { label: '失效', color: '#b1b3b8', bg: 'rgba(177,179,184,.18)' },
  query: { label: 'query', color: '#409eff', bg: 'rgba(64,158,255,.12)' },
  path: { label: 'path', color: '#67c23a', bg: 'rgba(103,194,58,.14)' },
  header: { label: 'header', color: '#909399', bg: 'rgba(144,147,153,.14)' },
};

const clone = <T,>(v: T): T => (v == null ? v : JSON.parse(JSON.stringify(v)));
const isObjectType = (t: ContractField['type']) => t === 'object';

/** 可编辑子字段列表（object→properties；array(items=object)→items.properties；其余 null） */
function childListOf(f: ContractField): ContractField[] | null {
  if (isObjectType(f.type)) return f.properties ?? null;
  if (f.type === 'array' && f.items?.type === 'object') return f.items.properties ?? null;
  return null;
}

const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  padding: '4px 0',
  '& + &': { borderTop: '1px solid var(--el-border-color-lighter)' },
});
const subtreeClass = css({
  marginLeft: '14px',
  paddingLeft: '8px',
  borderLeft: '1px dashed var(--el-border-color)',
});
const badgeClass = (origin: string) =>
  css({
    flexShrink: 0,
    fontSize: '12px',
    lineHeight: '18px',
    borderRadius: '3px',
    padding: '0 5px',
    color: ORIGIN_META[origin]?.color ?? '#909399',
    background: ORIGIN_META[origin]?.bg ?? 'rgba(144,147,153,.14)',
  });
const ghost = css({ color: 'var(--el-text-color-placeholder)' });
const opBtn = css({ padding: '0 2px', margin: '0' });
const headCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  color: 'var(--el-text-color-primary)',
  margin: '6px 0 4px',
});
const addRowClass = css({ color: 'var(--el-color-primary)', cursor: 'pointer' });
const staleRowClass = css({ opacity: 0.6 });
const csTog = css({ display: 'inline-flex', alignItems: 'center', gap: '4px' });

export default defineComponent({
  name: 'ContractEditor',
  props: {
    modelValue: { type: Object as PropType<ApiContract | null>, default: null },
    readonly: { type: Boolean, default: false },
    /** 是否展示「请求体（Body DTO）」区（调用方按请求方法判定：POST/PUT/DELETE 才传 true） */
    showBody: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    /** 内部可编辑副本（结构化变更后同步回 modelValue） */
    const fields = ref<ContractField[]>([]);
    const params = ref<ContractParam[]>([]);
    /** 请求体根字段（requestBody；object→properties 为顶层字段；array→items.properties） */
    const body = ref<ContractField | null>(null);
    const bodyIsArray = ref(false);
    const isArray = ref(false);
    const pagination = ref<{ listField?: string; totalField?: string } | undefined>(undefined);
    /** 展开状态：字段路径 key（如 `0/1`） */
    const expanded = ref<Set<string>>(new Set());

    const blankField = (): ContractField => ({ name: '', type: 'string', origin: 'manual' });
    const blankParam = (): ContractParam => ({ name: '', in: 'query', type: 'string', required: false });

    /** body 根为 object 时顶层字段在 properties；为 array（元素对象）时在 items.properties */
    const bodyRootList = (b: ContractField): ContractField[] => {
      if (b.type === 'array') {
        if (!b.items || b.items.type !== 'object') {
          b.items = { name: '', type: 'object', origin: 'manual', properties: [] };
        }
        return (b.items.properties ??= []);
      }
      return (b.properties ??= []);
    };

    const hasContent = computed(() => fields.value.length > 0 || params.value.length > 0 || !!body.value);

    const load = (m: ApiContract | null | undefined) => {
      fields.value = clone<ContractField[]>((m?.responseData as ContractField[]) ?? []) as ContractField[];
      params.value = clone<ContractParam[]>((m?.requestParams as ContractParam[]) ?? []) as ContractParam[];
      body.value = m?.requestBody ? clone<ContractField>(m.requestBody) : null;
      bodyIsArray.value = !!body.value && body.value.type === 'array';
      isArray.value = !!m?.responseIsArray;
      pagination.value = m?.pagination ? clone(m.pagination) : undefined;
      expanded.value = new Set();
    };
    /**
     * 自上次 commit 回传的同一对象（引用相等）回来时跳过 load——
     * 否则每次键入都会被自己的 update:modelValue 触发重载，树收起 + 输入失焦。
     * 只有调用方注入的「新对象」（如推断/重置/外部加载）才重载。
     */
    let lastEmit: unknown = undefined;
    watch(
      () => props.modelValue,
      (m) => {
        if (m === lastEmit) return;
        load(m);
        lastEmit = m;
      },
      { immediate: true },
    );

    /** 快照并回传；空契约（无字段无参数无 body 顶层字段）时传 null 表示清空 */
    const commit = () => {
      let plain: ApiContract | null;
      if (!hasContent.value) {
        plain = null;
      } else {
        // 请求体只在有顶层字段时才携带（根 object/array 形态与 bodyIsArray 一致）
        const bodyRoot = body.value;
        const bodyHasFields = !!bodyRoot && bodyRootList(bodyRoot).length > 0;
        plain = {
          responseData: clone(fields.value),
          requestParams: params.value.length ? clone(params.value) : undefined,
          ...(bodyHasFields ? { requestBody: clone(bodyRoot) } : {}),
          responseIsArray: isArray.value,
          ...(pagination.value ? { pagination: clone(pagination.value) } : {}),
          updatedAt: new Date().toISOString(),
        };
      }
      lastEmit = plain;
      emit('update:modelValue', plain);
    };

    // ===== 树操作 =====
    const toggle = (k: string) => {
      const s = new Set(expanded.value);
      if (s.has(k)) s.delete(k);
      else s.add(k);
      expanded.value = s;
    };

    const toggleType = (f: ContractField, type: ContractField['type']) => {
      f.type = type;
      if (isObjectType(type)) {
        if (!f.properties) f.properties = [];
        f.items = undefined;
      } else if (type === 'array') {
        f.properties = undefined;
        f.items = { name: '', type: 'object', origin: 'manual', properties: f.items?.properties ?? [] };
      } else {
        f.properties = undefined;
        f.items = undefined;
      }
      commit();
    };

    const setMeta = (f: ContractField, patch: Partial<ContractField>) => {
      Object.assign(f, clone(patch));
      commit();
    };

    const removeAt = (list: ContractField[], i: number) => {
      list.splice(i, 1);
      commit();
    };
    const move = (list: ContractField[], i: number, dir: -1 | 1) => {
      const j = i + dir;
      if (j < 0 || j >= list.length) return;
      const arr = list.splice(i, 1);
      list.splice(j, 0, arr[0]);
      commit();
    };
    const addChild = (list: ContractField[], f?: ContractField) => {
      if (f && isObjectType(f.type)) {
        if (!f.properties) f.properties = [];
        f.properties.push(blankField());
      } else if (f && f.type === 'array') {
        const items =
          f.items?.type === 'object'
            ? f.items
            : (f.items = { name: '', type: 'object', origin: 'manual', properties: [] });
        (items.properties ??= []).push(blankField());
      } else {
        list.push(blankField());
      }
      commit();
    };

    // ===== 参数表操作 =====
    const moveParam = (i: number, dir: -1 | 1) => {
      const j = i + dir;
      if (j < 0 || j >= params.value.length) return;
      const arr = params.value.splice(i, 1);
      params.value.splice(j, 0, arr[0]);
      commit();
    };

    // ===== 请求体操作 =====
    /** 首次添加时建 object 根；此后往根顶层列表 push 空字段 */
    const addBodyField = () => {
      if (!body.value) {
        body.value = { name: '', type: 'object', origin: 'manual', properties: [] };
        bodyIsArray.value = false;
      }
      bodyRootList(body.value).push(blankField());
      commit();
    };

    /** 「请求体顶层即数组」切换：object ↔ array(元素对象)，迁移顶层字段列表 */
    const toggleBodyArray = (v: boolean | string | number) => {
      const on = !!v;
      const b = body.value;
      if (b) {
        const list = bodyRootList(b);
        body.value =
          on === (b.type === 'array')
            ? b
            : on
              ? {
                  name: '',
                  type: 'array',
                  origin: b.origin,
                  items: { name: '', type: 'object', origin: 'manual', properties: list },
                }
              : { name: '', type: 'object', origin: b.origin, properties: list };
        bodyIsArray.value = on;
        commit();
      }
    };

    /** body 顶层字段列表（null 时为空数组，供渲染/判空） */
    const bodyList = (): ContractField[] => (body.value ? bodyRootList(body.value) : []);

    return () => {
      const ro = props.readonly;

      /** 字段树递归渲染（每层是独立的字段列表） */
      const renderList = (list: ContractField[], prefix: string) => (
        <div>
          {list.map((f, i) => renderRow(f, i, list, `${prefix}/${i}`))}
          {!ro ? (
            <div class={cx(rowClass, addRowClass)}>
              <ElIcon size="12" class={css({ marginLeft: '22px' })}>
                <Plus />
              </ElIcon>
              <span onClick={() => addChild(list)}>添加字段</span>
            </div>
          ) : null}
        </div>
      );

      const renderRow = (f: ContractField, i: number, list: ContractField[], key: string) => {
        const children = childListOf(f);
        const open = expanded.value.has(key);
        const scalarHint = f.type === 'array' && f.items && f.items.type !== 'object';
        return (
          <div>
            <div class={cx(rowClass, f.origin === 'stale' ? staleRowClass : undefined)}>
              {children ? (
                <ElButton link class={opBtn} onClick={() => toggle(key)}>
                  <ElIcon size="12">{open ? <CaretBottom /> : <CaretRight />}</ElIcon>
                </ElButton>
              ) : (
                <span class={css({ width: '16px', flexShrink: 0 })} />
              )}
              <span
                class={badgeClass(f.origin)}
                title={f.origin === 'stale' ? '页面已不使用此字段（保留供参考）' : `来源：${f.origin}`}
              >
                {ORIGIN_META[f.origin]?.label ?? f.origin}
              </span>
              <ElInput
                class={css({ width: '140px', flexShrink: 0 })}
                modelValue={f.name}
                disabled={ro}
                placeholder="字段名"
                onUpdate:modelValue={(v: string) => {
                  f.name = v;
                  commit();
                }}
              />
              <ElSelect
                class={css({ width: '120px', flexShrink: 0 })}
                modelValue={f.type}
                disabled={ro}
                onChange={(v: ContractField['type']) => toggleType(f, v)}
              >
                {FIELD_TYPES.map((t) => (
                  <ElOption key={t} label={t} value={t} />
                ))}
              </ElSelect>
              {f.origin !== 'stale' ? (
                <ElCheckbox
                  class={css({ flexShrink: 0, marginRight: '0' })}
                  modelValue={!!f.required}
                  disabled={ro}
                  onChange={(v: boolean | string | number) => {
                    f.required = !!v;
                    commit();
                  }}
                  label="必填"
                />
              ) : null}
              {scalarHint ? (
                <span class={cx(ghost, css({ fontSize: '12px', flexShrink: 0 }))}>元素:{f.items?.type}</span>
              ) : null}
              {!ro ? (
                <>
                  <ElPopover trigger="click" width="260">
                    {{
                      reference: () => (
                        <ElButton link class={opBtn}>
                          <span title="描述/示例/格式/enum">{f.description ? '🛈' : '·'}</span>
                        </ElButton>
                      ),
                      default: () => (
                        <div class={css({ display: 'flex', flexDirection: 'column', gap: '8px' })}>
                          <div>
                            <div
                              class={css({
                                fontSize: '13px',
                                color: 'var(--el-text-color-secondary)',
                                marginBottom: '4px',
                              })}
                            >
                              描述
                            </div>
                            <ElInput
                              modelValue={f.description}
                              placeholder="给后端看的字段说明"
                              onUpdate:modelValue={(v: string) => setMeta(f, { description: v })}
                            />
                          </div>
                          <div>
                            <div
                              class={css({
                                fontSize: '13px',
                                color: 'var(--el-text-color-secondary)',
                                marginBottom: '4px',
                              })}
                            >
                              示例
                            </div>
                            <ElInput
                              modelValue={f.example == null ? '' : String(f.example)}
                              placeholder="示例值"
                              onUpdate:modelValue={(v: string) => setMeta(f, { example: v })}
                            />
                          </div>
                          <div>
                            <div
                              class={css({
                                fontSize: '13px',
                                color: 'var(--el-text-color-secondary)',
                                marginBottom: '4px',
                              })}
                            >
                              format（可选）
                            </div>
                            <ElInput
                              modelValue={f.format}
                              placeholder="如 date-time / email / int64"
                              onUpdate:modelValue={(v: string) => setMeta(f, { format: v })}
                            />
                          </div>
                          <div>
                            <div
                              class={css({
                                fontSize: '13px',
                                color: 'var(--el-text-color-secondary)',
                                marginBottom: '4px',
                              })}
                            >
                              enum（每行一个）
                            </div>
                            <ElInput
                              type="textarea"
                              rows={3}
                              modelValue={(f.enum ?? []).map((e) => String(e)).join('\n')}
                              onUpdate:modelValue={(v: string) =>
                                setMeta(f, {
                                  enum: v
                                    .split('\n')
                                    .map((s) => s.trim())
                                    .filter(Boolean),
                                })
                              }
                            />
                          </div>
                          {children ? (
                            <ElButton disabled={!f.properties && f.type !== 'array'} onClick={() => addChild(list, f)}>
                              + 添加子字段
                            </ElButton>
                          ) : null}
                        </div>
                      ),
                    }}
                  </ElPopover>
                  <ElButton link class={opBtn} disabled={i === 0} onClick={() => move(list, i, -1)}>
                    <ElIcon size="12">
                      <ArrowUp />
                    </ElIcon>
                  </ElButton>
                  <ElButton link class={opBtn} disabled={i === list.length - 1} onClick={() => move(list, i, 1)}>
                    <ElIcon size="12">
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                  <ElButton link class={opBtn} type="danger" onClick={() => removeAt(list, i)}>
                    <ElIcon size="12">
                      <Delete />
                    </ElIcon>
                  </ElButton>
                </>
              ) : null}
            </div>
            {open && children ? <div class={subtreeClass}>{renderList(children, key)}</div> : null}
          </div>
        );
      };

      const renderParams = () => (
        <div>
          <div class={headCss}>请求参数（DTO：query/path/header）</div>
          {params.value.map((p, i) => (
            <div class={rowClass} key={i}>
              <span class={badgeClass(p.in)}>{p.in}</span>
              <ElInput
                class={css({ width: '130px', flexShrink: 0 })}
                modelValue={p.name}
                disabled={ro}
                placeholder="参数名"
                onUpdate:modelValue={(v: string) => {
                  p.name = v;
                  commit();
                }}
              />
              <ElSelect
                class={css({ width: '90px', flexShrink: 0 })}
                modelValue={p.in}
                disabled={ro}
                onChange={(v: ContractParam['in']) => {
                  p.in = v;
                  commit();
                }}
              >
                {PARAM_INS.map((t) => (
                  <ElOption key={t} label={t} value={t} />
                ))}
              </ElSelect>
              <ElSelect
                class={css({ width: '120px', flexShrink: 0 })}
                modelValue={p.type}
                disabled={ro}
                onChange={(v: ContractParam['type']) => {
                  p.type = v;
                  commit();
                }}
              >
                {PARAM_TYPES.map((t) => (
                  <ElOption key={t} label={t} value={t} />
                ))}
              </ElSelect>
              <ElCheckbox
                class={css({ flexShrink: 0, marginRight: '0' })}
                modelValue={!!p.required}
                disabled={ro}
                onChange={(v: boolean | string | number) => {
                  p.required = !!v;
                  commit();
                }}
                label="必填"
              />
              {!ro ? (
                <>
                  <ElPopover trigger="click" width="240">
                    {{
                      reference: () => (
                        <ElButton link class={opBtn}>
                          <span title="描述/示例">{p.description ? '🛈' : '·'}</span>
                        </ElButton>
                      ),
                      default: () => (
                        <div class={css({ display: 'flex', flexDirection: 'column', gap: '8px' })}>
                          <ElInput
                            modelValue={p.description}
                            placeholder="说明"
                            onUpdate:modelValue={(v: string) => {
                              p.description = v;
                              commit();
                            }}
                          />
                          <ElInput
                            modelValue={p.example == null ? '' : String(p.example)}
                            placeholder="示例值"
                            onUpdate:modelValue={(v: string) => {
                              p.example = v;
                              commit();
                            }}
                          />
                        </div>
                      ),
                    }}
                  </ElPopover>
                  <ElButton link class={opBtn} disabled={i === 0} onClick={() => moveParam(i, -1)}>
                    <ElIcon size="12">
                      <ArrowUp />
                    </ElIcon>
                  </ElButton>
                  <ElButton link class={opBtn} disabled={i === params.value.length - 1} onClick={() => moveParam(i, 1)}>
                    <ElIcon size="12">
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                  <ElButton
                    link
                    class={opBtn}
                    type="danger"
                    onClick={() => {
                      params.value.splice(i, 1);
                      commit();
                    }}
                  >
                    <ElIcon size="12">
                      <Delete />
                    </ElIcon>
                  </ElButton>
                </>
              ) : null}
            </div>
          ))}
          {!ro ? (
            <div class={cx(rowClass, addRowClass)}>
              <ElIcon size="12" class={css({ marginLeft: '22px' })}>
                <Plus />
              </ElIcon>
              <span
                onClick={() => {
                  params.value.push(blankParam());
                  commit();
                }}
              >
                添加参数
              </span>
            </div>
          ) : null}
        </div>
      );

      return (
        <div>
          <div class={cx(rowClass, css({ marginTop: '0' }))}>
            <span class={css({ fontWeight: 600 })}>出参字段（渲染 VO）</span>
            <span class={cx(ghost, css({ marginLeft: '8px', flex: '1' }))}>
              作用在信封 {`{code, data, msg}`} 解包后的那一层
            </span>
            {!ro ? (
              <span class={csTog}>
                <ElSwitch
                  modelValue={isArray.value}
                  onChange={(v: boolean | string | number) => {
                    isArray.value = !!v;
                    commit();
                  }}
                />
                <span class={css({ marginLeft: '6px' })}>响应顶层即数组</span>
              </span>
            ) : null}
          </div>
          {renderList(fields.value, '')}
          {pagination.value?.listField ? (
            <div class={css({ fontSize: '13px', color: 'var(--el-text-color-secondary)', margin: '4px 0' })}>
              分页：行列表 {pagination.value.listField}，总数 {pagination.value.totalField || '（未标）'}
            </div>
          ) : null}
          {props.showBody && (body.value || !ro) ? (
            <div>
              <div class={cx(rowClass, css({ marginTop: '8px' }))}>
                <span class={css({ fontWeight: 600 })}>请求体字段（Body DTO）</span>
                <span class={cx(ghost, css({ marginLeft: '8px', flex: '1' }))}>POST/PUT/DELETE 请求体 JSON 结构</span>
                {!ro && body.value ? (
                  <span class={csTog}>
                    <ElSwitch
                      modelValue={bodyIsArray.value}
                      onChange={(v: boolean | string | number) => {
                        toggleBodyArray(v);
                      }}
                    />
                    <span class={css({ marginLeft: '6px' })}>请求体顶层即数组</span>
                  </span>
                ) : null}
              </div>
              {body.value ? (
                renderList(bodyList(), 'b')
              ) : (
                <div class={cx(rowClass, addRowClass)}>
                  <ElIcon size="12" class={css({ marginLeft: '22px' })}>
                    <Plus />
                  </ElIcon>
                  <span onClick={addBodyField}>添加请求体字段</span>
                </div>
              )}
            </div>
          ) : null}
          {params.value.length || !ro ? renderParams() : null}
        </div>
      );
    };
  },
});
