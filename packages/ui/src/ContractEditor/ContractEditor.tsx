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

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));
const isObjectType = (type: ContractField['type']) => type === 'object';

/** 可编辑子字段列表（object→properties；array(items=object)→items.properties；其余 null） */
function childListOf(field: ContractField): ContractField[] | null {
  if (isObjectType(field.type)) return field.properties ?? null;
  if (field.type === 'array' && field.items?.type === 'object') return field.items.properties ?? null;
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
    const bodyRootList = (rootField: ContractField): ContractField[] => {
      if (rootField.type === 'array') {
        if (!rootField.items || rootField.items.type !== 'object') {
          rootField.items = { name: '', type: 'object', origin: 'manual', properties: [] };
        }
        return (rootField.items.properties ??= []);
      }
      return (rootField.properties ??= []);
    };

    const hasContent = computed(() => fields.value.length > 0 || params.value.length > 0 || !!body.value);

    const load = (contract: ApiContract | null | undefined) => {
      fields.value = clone<ContractField[]>((contract?.responseData as ContractField[]) ?? []) as ContractField[];
      params.value = clone<ContractParam[]>((contract?.requestParams as ContractParam[]) ?? []) as ContractParam[];
      body.value = contract?.requestBody ? clone<ContractField>(contract.requestBody) : null;
      bodyIsArray.value = !!body.value && body.value.type === 'array';
      isArray.value = !!contract?.responseIsArray;
      pagination.value = contract?.pagination ? clone(contract.pagination) : undefined;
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
      (contract) => {
        if (contract === lastEmit) return;
        load(contract);
        lastEmit = contract;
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
    const toggle = (key: string) => {
      const nextExpanded = new Set(expanded.value);
      if (nextExpanded.has(key)) nextExpanded.delete(key);
      else nextExpanded.add(key);
      expanded.value = nextExpanded;
    };

    const toggleType = (field: ContractField, type: ContractField['type']) => {
      field.type = type;
      if (isObjectType(type)) {
        if (!field.properties) field.properties = [];
        field.items = undefined;
      } else if (type === 'array') {
        field.properties = undefined;
        field.items = { name: '', type: 'object', origin: 'manual', properties: field.items?.properties ?? [] };
      } else {
        field.properties = undefined;
        field.items = undefined;
      }
      commit();
    };

    const setMeta = (field: ContractField, patch: Partial<ContractField>) => {
      Object.assign(field, clone(patch));
      commit();
    };

    const removeAt = (list: ContractField[], index: number) => {
      list.splice(index, 1);
      commit();
    };
    const move = (list: ContractField[], index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= list.length) return;
      const removed = list.splice(index, 1);
      list.splice(targetIndex, 0, removed[0]);
      commit();
    };
    const addChild = (list: ContractField[], field?: ContractField) => {
      if (field && isObjectType(field.type)) {
        if (!field.properties) field.properties = [];
        field.properties.push(blankField());
      } else if (field && field.type === 'array') {
        const items =
          field.items?.type === 'object'
            ? field.items
            : (field.items = { name: '', type: 'object', origin: 'manual', properties: [] });
        (items.properties ??= []).push(blankField());
      } else {
        list.push(blankField());
      }
      commit();
    };

    // ===== 参数表操作 =====
    const moveParam = (index: number, direction: -1 | 1) => {
      const targetIndex = index + direction;
      if (targetIndex < 0 || targetIndex >= params.value.length) return;
      const removed = params.value.splice(index, 1);
      params.value.splice(targetIndex, 0, removed[0]);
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
    const toggleBodyArray = (value: boolean | string | number) => {
      const on = !!value;
      const rootField = body.value;
      if (rootField) {
        const list = bodyRootList(rootField);
        body.value =
          on === (rootField.type === 'array')
            ? rootField
            : on
              ? {
                  name: '',
                  type: 'array',
                  origin: rootField.origin,
                  items: { name: '', type: 'object', origin: 'manual', properties: list },
                }
              : { name: '', type: 'object', origin: rootField.origin, properties: list };
        bodyIsArray.value = on;
        commit();
      }
    };

    /** body 顶层字段列表（null 时为空数组，供渲染/判空） */
    const bodyList = (): ContractField[] => (body.value ? bodyRootList(body.value) : []);

    return () => {
      const isReadonly = props.readonly;

      /** 字段树递归渲染（每层是独立的字段列表） */
      const renderList = (list: ContractField[], prefix: string) => (
        <div>
          {list.map((field, index) => renderRow(field, index, list, `${prefix}/${index}`))}
          {!isReadonly ? (
            <div class={cx(rowClass, addRowClass)}>
              <ElIcon size="12" class={css({ marginLeft: '22px' })}>
                <Plus />
              </ElIcon>
              <span onClick={() => addChild(list)}>添加字段</span>
            </div>
          ) : null}
        </div>
      );

      const renderRow = (field: ContractField, index: number, list: ContractField[], key: string) => {
        const children = childListOf(field);
        const open = expanded.value.has(key);
        const scalarHint = field.type === 'array' && field.items && field.items.type !== 'object';
        return (
          <div>
            <div class={cx(rowClass, field.origin === 'stale' ? staleRowClass : undefined)}>
              {children ? (
                <ElButton link class={opBtn} onClick={() => toggle(key)}>
                  <ElIcon size="12">{open ? <CaretBottom /> : <CaretRight />}</ElIcon>
                </ElButton>
              ) : (
                <span class={css({ width: '16px', flexShrink: 0 })} />
              )}
              <span
                class={badgeClass(field.origin)}
                title={field.origin === 'stale' ? '页面已不使用此字段（保留供参考）' : `来源：${field.origin}`}
              >
                {ORIGIN_META[field.origin]?.label ?? field.origin}
              </span>
              <ElInput
                class={css({ width: '140px', flexShrink: 0 })}
                modelValue={field.name}
                disabled={isReadonly}
                placeholder="字段名"
                onUpdate:modelValue={(value: string) => {
                  field.name = value;
                  commit();
                }}
              />
              <ElSelect
                class={css({ width: '120px', flexShrink: 0 })}
                modelValue={field.type}
                disabled={isReadonly}
                onChange={(value: ContractField['type']) => toggleType(field, value)}
              >
                {FIELD_TYPES.map((type) => (
                  <ElOption key={type} label={type} value={type} />
                ))}
              </ElSelect>
              {field.origin !== 'stale' ? (
                <ElCheckbox
                  class={css({ flexShrink: 0, marginRight: '0' })}
                  modelValue={!!field.required}
                  disabled={isReadonly}
                  onChange={(value: boolean | string | number) => {
                    field.required = !!value;
                    commit();
                  }}
                  label="必填"
                />
              ) : null}
              {scalarHint ? (
                <span class={cx(ghost, css({ fontSize: '12px', flexShrink: 0 }))}>元素:{field.items?.type}</span>
              ) : null}
              {!isReadonly ? (
                <>
                  <ElPopover trigger="click" width="260">
                    {{
                      reference: () => (
                        <ElButton link class={opBtn}>
                          <span title="描述/示例/格式/enum">{field.description ? '🛈' : '·'}</span>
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
                              modelValue={field.description}
                              placeholder="给后端看的字段说明"
                              onUpdate:modelValue={(value: string) => setMeta(field, { description: value })}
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
                              modelValue={field.example == null ? '' : String(field.example)}
                              placeholder="示例值"
                              onUpdate:modelValue={(value: string) => setMeta(field, { example: value })}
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
                              modelValue={field.format}
                              placeholder="如 date-time / email / int64"
                              onUpdate:modelValue={(value: string) => setMeta(field, { format: value })}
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
                              modelValue={(field.enum ?? []).map((entry) => String(entry)).join('\n')}
                              onUpdate:modelValue={(value: string) =>
                                setMeta(field, {
                                  enum: value
                                    .split('\n')
                                    .map((entry) => entry.trim())
                                    .filter(Boolean),
                                })
                              }
                            />
                          </div>
                          {children ? (
                            <ElButton
                              disabled={!field.properties && field.type !== 'array'}
                              onClick={() => addChild(list, field)}
                            >
                              + 添加子字段
                            </ElButton>
                          ) : null}
                        </div>
                      ),
                    }}
                  </ElPopover>
                  <ElButton link class={opBtn} disabled={index === 0} onClick={() => move(list, index, -1)}>
                    <ElIcon size="12">
                      <ArrowUp />
                    </ElIcon>
                  </ElButton>
                  <ElButton
                    link
                    class={opBtn}
                    disabled={index === list.length - 1}
                    onClick={() => move(list, index, 1)}
                  >
                    <ElIcon size="12">
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                  <ElButton link class={opBtn} type="danger" onClick={() => removeAt(list, index)}>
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
          {params.value.map((param, index) => (
            <div class={rowClass} key={index}>
              <span class={badgeClass(param.in)}>{param.in}</span>
              <ElInput
                class={css({ width: '130px', flexShrink: 0 })}
                modelValue={param.name}
                disabled={isReadonly}
                placeholder="参数名"
                onUpdate:modelValue={(value: string) => {
                  param.name = value;
                  commit();
                }}
              />
              <ElSelect
                class={css({ width: '90px', flexShrink: 0 })}
                modelValue={param.in}
                disabled={isReadonly}
                onChange={(value: ContractParam['in']) => {
                  param.in = value;
                  commit();
                }}
              >
                {PARAM_INS.map((type) => (
                  <ElOption key={type} label={type} value={type} />
                ))}
              </ElSelect>
              <ElSelect
                class={css({ width: '120px', flexShrink: 0 })}
                modelValue={param.type}
                disabled={isReadonly}
                onChange={(value: ContractParam['type']) => {
                  param.type = value;
                  commit();
                }}
              >
                {PARAM_TYPES.map((type) => (
                  <ElOption key={type} label={type} value={type} />
                ))}
              </ElSelect>
              <ElCheckbox
                class={css({ flexShrink: 0, marginRight: '0' })}
                modelValue={!!param.required}
                disabled={isReadonly}
                onChange={(value: boolean | string | number) => {
                  param.required = !!value;
                  commit();
                }}
                label="必填"
              />
              {!isReadonly ? (
                <>
                  <ElPopover trigger="click" width="240">
                    {{
                      reference: () => (
                        <ElButton link class={opBtn}>
                          <span title="描述/示例">{param.description ? '🛈' : '·'}</span>
                        </ElButton>
                      ),
                      default: () => (
                        <div class={css({ display: 'flex', flexDirection: 'column', gap: '8px' })}>
                          <ElInput
                            modelValue={param.description}
                            placeholder="说明"
                            onUpdate:modelValue={(value: string) => {
                              param.description = value;
                              commit();
                            }}
                          />
                          <ElInput
                            modelValue={param.example == null ? '' : String(param.example)}
                            placeholder="示例值"
                            onUpdate:modelValue={(value: string) => {
                              param.example = value;
                              commit();
                            }}
                          />
                        </div>
                      ),
                    }}
                  </ElPopover>
                  <ElButton link class={opBtn} disabled={index === 0} onClick={() => moveParam(index, -1)}>
                    <ElIcon size="12">
                      <ArrowUp />
                    </ElIcon>
                  </ElButton>
                  <ElButton
                    link
                    class={opBtn}
                    disabled={index === params.value.length - 1}
                    onClick={() => moveParam(index, 1)}
                  >
                    <ElIcon size="12">
                      <ArrowDown />
                    </ElIcon>
                  </ElButton>
                  <ElButton
                    link
                    class={opBtn}
                    type="danger"
                    onClick={() => {
                      params.value.splice(index, 1);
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
          {!isReadonly ? (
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
            {!isReadonly ? (
              <span class={csTog}>
                <ElSwitch
                  modelValue={isArray.value}
                  onChange={(value: boolean | string | number) => {
                    isArray.value = !!value;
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
          {props.showBody && (body.value || !isReadonly) ? (
            <div>
              <div class={cx(rowClass, css({ marginTop: '8px' }))}>
                <span class={css({ fontWeight: 600 })}>请求体字段（Body DTO）</span>
                <span class={cx(ghost, css({ marginLeft: '8px', flex: '1' }))}>POST/PUT/DELETE 请求体 JSON 结构</span>
                {!isReadonly && body.value ? (
                  <span class={csTog}>
                    <ElSwitch
                      modelValue={bodyIsArray.value}
                      onChange={(value: boolean | string | number) => {
                        toggleBodyArray(value);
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
          {params.value.length || !isReadonly ? renderParams() : null}
        </div>
      );
    };
  },
});
