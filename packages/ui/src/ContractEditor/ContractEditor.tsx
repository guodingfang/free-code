import { computed, defineComponent, ref, watch, type PropType } from 'vue';
import {
  ElButton,
  ElCheckbox,
  ElIcon,
  ElInput,
  ElMessageBox,
  ElOption,
  ElPopover,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { ArrowDown, ArrowUp, CaretBottom, CaretRight, Delete, InfoFilled, Plus } from '@element-plus/icons-vue';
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

/** 删除二次确认：确认返回 true，取消（ElMessageBox reject）返回 false */
const confirmRemove = (message: string): Promise<boolean> =>
  ElMessageBox.confirm(message, '删除确认', {
    type: 'warning',
    confirmButtonText: '删除',
    cancelButtonText: '取消',
    confirmButtonClass: 'el-button--danger',
  })
    .then(() => true)
    .catch(() => false);

const ORIGIN_META: Record<string, { label: string; color: string; bg: string }> = {
  consumed: {
    label: '消费',
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  },
  sample: { label: '样例', color: 'var(--foreground-color-secondary)', bg: 'var(--background-color-subtle)' },
  manual: {
    label: '手工',
    color: 'var(--warning-color)',
    bg: 'color-mix(in srgb, var(--warning-color) 14%, transparent)',
  },
  stale: { label: '失效', color: 'var(--foreground-color-disabled)', bg: 'var(--background-color-subtle)' },
  query: {
    label: 'query',
    color: 'var(--primary-color)',
    bg: 'color-mix(in srgb, var(--primary-color) 12%, transparent)',
  },
  path: {
    label: 'path',
    color: 'var(--success-color)',
    bg: 'color-mix(in srgb, var(--success-color) 14%, transparent)',
  },
  header: { label: 'header', color: 'var(--foreground-color-secondary)', bg: 'var(--background-color-subtle)' },
};

const clone = <T,>(value: T): T => (value == null ? value : JSON.parse(JSON.stringify(value)));
const isObjectType = (type: ContractField['type']) => type === 'object';

/** 可编辑子字段列表（object→properties；array(items=object)→items.properties；其余 null） */
function childListOf(field: ContractField): ContractField[] | null {
  if (isObjectType(field.type)) return field.properties ?? null;
  if (field.type === 'array' && field.items?.type === 'object') return field.items.properties ?? null;
  return null;
}

/* ===== 容器：每个区块是一张卡片（次级面标题条 + 表面色内容区） ===== */
const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '10px',
});

const cardClass = css({
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color)',
  overflow: 'hidden',
});

const cardHeadClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '7px 12px',
  background: 'var(--background-color-subtle)',
  borderBottom: '1px solid var(--border-color-light)',
});

const cardTitleClass = css({
  flexShrink: 0,
  fontSize: '13px',
  fontWeight: 600,
  color: 'var(--foreground-color-emphasis)',
});

const cardHintClass = css({
  flex: 1,
  minWidth: 0,
  overflow: 'hidden',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const cardBodyClass = css({
  padding: '6px 8px 8px',
});

const switchLabelClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: '6px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
});

/* ===== 字段行 ===== */
// 操作按钮默认隐藏，悬浮 / 键盘聚焦时出现，行内只留「名称 + 类型 + 必填 + 来源」
const rowClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '6px',
  minHeight: '36px',
  padding: '3px 6px',
  borderRadius: '6px',
  transition: 'background-color 0.15s',
  '&:hover': { background: 'var(--background-color-hover)' },
  '&:hover .contract-row-actions, &:focus-within .contract-row-actions': {
    opacity: 1,
    pointerEvents: 'auto',
  },
});

const subtreeClass = css({
  marginLeft: '18px',
  paddingLeft: '10px',
  borderLeft: '1px solid var(--border-color-light)',
});

const toggleClass = css({
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  justifyContent: 'center',
  width: '18px',
  height: '18px',
  padding: 0,
  border: 'none',
  borderRadius: '4px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover': { background: 'var(--background-color-subtle)', color: 'var(--foreground-color-emphasis)' },
});

const caretPlaceholderClass = css({ width: '18px', flexShrink: 0 });

const nameInputClass = css({ width: '160px', flexShrink: 0 });

const typeSelectClass = css({ width: '110px', flexShrink: 0 });

const requiredClass = css({
  flexShrink: 0,
  marginRight: 0,
  '& .el-checkbox__label': {
    paddingLeft: '4px',
    fontSize: '12px',
    color: 'var(--foreground-color-secondary)',
  },
});

const scalarHintClass = css({
  flexShrink: 0,
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
});

const badgeClass = (origin: string) =>
  css({
    flexShrink: 0,
    fontSize: '11px',
    lineHeight: '16px',
    borderRadius: '4px',
    padding: '0 5px',
    color: ORIGIN_META[origin]?.color ?? 'var(--foreground-color-secondary)',
    background: ORIGIN_META[origin]?.bg ?? 'var(--background-color-subtle)',
  });

const actionsClass = css({
  marginLeft: 'auto',
  display: 'inline-flex',
  flexShrink: 0,
  alignItems: 'center',
  gap: '2px',
  opacity: 0,
  // 隐藏时同时禁用指针事件，避免在空白处误点到看不见的删除按钮
  pointerEvents: 'none',
  transition: 'opacity 0.15s',
});

const iconBtnClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '22px',
  height: '22px',
  padding: 0,
  border: 'none',
  borderRadius: '5px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  cursor: 'pointer',
  transition: 'background-color 0.15s, color 0.15s',
  '&:hover:not(:disabled)': {
    background: 'var(--background-color-subtle)',
    color: 'var(--foreground-color-emphasis)',
  },
  '&:disabled': { color: 'var(--foreground-color-disabled)', cursor: 'not-allowed' },
});

const dangerIconBtnClass = css({
  '&:hover:not(:disabled)': {
    background: 'color-mix(in srgb, var(--danger-color) 12%, transparent)',
    color: 'var(--danger-color)',
  },
});

// 信息按钮常驻（提示该字段还带描述 / 示例），有描述时点亮主色
const infoBtnClass = css({
  flexShrink: 0,
  '&:hover:not(:disabled)': {
    background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
    color: 'var(--primary-color)',
  },
});

const addRowClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '4px',
  width: '100%',
  marginTop: '6px',
  padding: '5px 8px',
  border: '1px dashed var(--border-color)',
  borderRadius: '6px',
  background: 'transparent',
  color: 'var(--foreground-color-secondary)',
  fontSize: '12px',
  cursor: 'pointer',
  transition: 'background-color 0.15s, border-color 0.15s, color 0.15s',
  '&:hover': {
    borderColor: 'var(--primary-color)',
    background: 'color-mix(in srgb, var(--primary-color) 8%, transparent)',
    color: 'var(--primary-color)',
  },
});

const staleRowClass = css({ opacity: 0.55 });

const emptyClass = css({
  padding: '12px 0',
  fontSize: '12px',
  color: 'var(--foreground-color-disabled)',
  textAlign: 'center',
});

const paginationClass = css({
  display: 'inline-flex',
  alignItems: 'center',
  marginTop: '6px',
  padding: '1px 8px',
  borderRadius: '10px',
  background: 'var(--background-color-subtle)',
  fontSize: '11px',
  color: 'var(--foreground-color-secondary)',
});

const popoverClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '8px',
});

const popoverLabelClass = css({
  marginBottom: '4px',
  fontSize: '12px',
  color: 'var(--foreground-color-secondary)',
});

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

    const removeAt = async (list: ContractField[], index: number) => {
      const targetField = list[index];
      if (!targetField) return;
      const childCount = targetField.properties?.length ?? targetField.items?.properties?.length ?? 0;
      const ok = await confirmRemove(
        childCount
          ? `确定删除字段「${targetField.name || '未命名字段'}」及其下 ${childCount} 个子字段吗？`
          : `确定删除字段「${targetField.name || '未命名字段'}」吗？`,
      );
      if (!ok) return;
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
            <button type="button" class={addRowClass} onClick={() => addChild(list)}>
              <ElIcon size={12}>
                <Plus />
              </ElIcon>
              <span>添加字段</span>
            </button>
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
                <button type="button" class={toggleClass} onClick={() => toggle(key)}>
                  <ElIcon size={12}>{open ? <CaretBottom /> : <CaretRight />}</ElIcon>
                </button>
              ) : (
                <span class={caretPlaceholderClass} />
              )}
              <ElInput
                class={nameInputClass}
                size="small"
                modelValue={field.name}
                disabled={isReadonly}
                placeholder="字段名"
                onUpdate:modelValue={(value: string) => {
                  field.name = value;
                  commit();
                }}
              />
              <ElSelect
                class={typeSelectClass}
                size="small"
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
                  class={requiredClass}
                  size="small"
                  modelValue={!!field.required}
                  disabled={isReadonly}
                  onChange={(value: boolean | string | number) => {
                    field.required = !!value;
                    commit();
                  }}
                  label="必填"
                />
              ) : null}
              {scalarHint ? <span class={scalarHintClass}>元素:{field.items?.type}</span> : null}
              <span
                class={badgeClass(field.origin)}
                title={field.origin === 'stale' ? '页面已不使用此字段（保留供参考）' : `来源：${field.origin}`}
              >
                {ORIGIN_META[field.origin]?.label ?? field.origin}
              </span>
              {!isReadonly ? (
                <>
                  <ElPopover trigger="click" width="260">
                    {{
                      reference: () => (
                        <button type="button" class={cx(iconBtnClass, infoBtnClass)} title="描述 / 示例 / 格式 / enum">
                          <ElIcon size={13} style={{ color: field.description ? 'var(--primary-color)' : undefined }}>
                            <InfoFilled />
                          </ElIcon>
                        </button>
                      ),
                      default: () => (
                        <div class={popoverClass}>
                          <div>
                            <div class={popoverLabelClass}>描述</div>
                            <ElInput
                              size="small"
                              modelValue={field.description}
                              placeholder="给后端看的字段说明"
                              onUpdate:modelValue={(value: string) => setMeta(field, { description: value })}
                            />
                          </div>
                          <div>
                            <div class={popoverLabelClass}>示例</div>
                            <ElInput
                              size="small"
                              modelValue={field.example == null ? '' : String(field.example)}
                              placeholder="示例值"
                              onUpdate:modelValue={(value: string) => setMeta(field, { example: value })}
                            />
                          </div>
                          <div>
                            <div class={popoverLabelClass}>format（可选）</div>
                            <ElInput
                              size="small"
                              modelValue={field.format}
                              placeholder="如 date-time / email / int64"
                              onUpdate:modelValue={(value: string) => setMeta(field, { format: value })}
                            />
                          </div>
                          <div>
                            <div class={popoverLabelClass}>enum（每行一个）</div>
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
                              size="small"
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
                  <span class={cx(actionsClass, 'contract-row-actions')}>
                    <button
                      type="button"
                      class={iconBtnClass}
                      title="上移"
                      disabled={index === 0}
                      onClick={() => move(list, index, -1)}
                    >
                      <ElIcon size={12}>
                        <ArrowUp />
                      </ElIcon>
                    </button>
                    <button
                      type="button"
                      class={iconBtnClass}
                      title="下移"
                      disabled={index === list.length - 1}
                      onClick={() => move(list, index, 1)}
                    >
                      <ElIcon size={12}>
                        <ArrowDown />
                      </ElIcon>
                    </button>
                    <button
                      type="button"
                      class={cx(iconBtnClass, dangerIconBtnClass)}
                      title="删除字段"
                      onClick={() => removeAt(list, index)}
                    >
                      <ElIcon size={12}>
                        <Delete />
                      </ElIcon>
                    </button>
                  </span>
                </>
              ) : null}
            </div>
            {open && children ? <div class={subtreeClass}>{renderList(children, key)}</div> : null}
          </div>
        );
      };

      const renderParams = () => (
        <section class={cardClass}>
          <div class={cardHeadClass}>
            <span class={cardTitleClass}>请求参数</span>
            <span class={cardHintClass}>DTO：query / path / header</span>
          </div>
          <div class={cardBodyClass}>
            {params.value.length ? (
              params.value.map((param, index) => (
                <div class={rowClass} key={index}>
                  <span class={badgeClass(param.in)}>{param.in}</span>
                  <ElInput
                    class={nameInputClass}
                    size="small"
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
                    size="small"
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
                    class={typeSelectClass}
                    size="small"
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
                    class={requiredClass}
                    size="small"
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
                            <button type="button" class={cx(iconBtnClass, infoBtnClass)} title="描述 / 示例">
                              <ElIcon
                                size={13}
                                style={{ color: param.description ? 'var(--primary-color)' : undefined }}
                              >
                                <InfoFilled />
                              </ElIcon>
                            </button>
                          ),
                          default: () => (
                            <div class={popoverClass}>
                              <ElInput
                                size="small"
                                modelValue={param.description}
                                placeholder="说明"
                                onUpdate:modelValue={(value: string) => {
                                  param.description = value;
                                  commit();
                                }}
                              />
                              <ElInput
                                size="small"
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
                      <span class={cx(actionsClass, 'contract-row-actions')}>
                        <button
                          type="button"
                          class={iconBtnClass}
                          title="上移"
                          disabled={index === 0}
                          onClick={() => moveParam(index, -1)}
                        >
                          <ElIcon size={12}>
                            <ArrowUp />
                          </ElIcon>
                        </button>
                        <button
                          type="button"
                          class={iconBtnClass}
                          title="下移"
                          disabled={index === params.value.length - 1}
                          onClick={() => moveParam(index, 1)}
                        >
                          <ElIcon size={12}>
                            <ArrowDown />
                          </ElIcon>
                        </button>
                        <button
                          type="button"
                          class={cx(iconBtnClass, dangerIconBtnClass)}
                          title="删除参数"
                          onClick={async () => {
                            const targetParam = params.value[index];
                            if (!targetParam) return;
                            const ok = await confirmRemove(
                              `确定删除参数「${targetParam.name || `第 ${index + 1} 个参数`}」吗？`,
                            );
                            if (!ok) return;
                            params.value.splice(index, 1);
                            commit();
                          }}
                        >
                          <ElIcon size={12}>
                            <Delete />
                          </ElIcon>
                        </button>
                      </span>
                    </>
                  ) : null}
                </div>
              ))
            ) : (
              <div class={emptyClass}>暂无请求参数</div>
            )}
            {!isReadonly ? (
              <button
                type="button"
                class={addRowClass}
                onClick={() => {
                  params.value.push(blankParam());
                  commit();
                }}
              >
                <ElIcon size={12}>
                  <Plus />
                </ElIcon>
                <span>添加参数</span>
              </button>
            ) : null}
          </div>
        </section>
      );

      return (
        <div class={rootClass}>
          <section class={cardClass}>
            <div class={cardHeadClass}>
              <span class={cardTitleClass}>出参字段</span>
              <span class={cardHintClass}>
                渲染 VO · 作用在信封 <code>{'{code, data, msg}'}</code> 解包后的那一层
              </span>
              {!isReadonly ? (
                <label class={switchLabelClass}>
                  <ElSwitch
                    size="small"
                    modelValue={isArray.value}
                    onChange={(value: boolean | string | number) => {
                      isArray.value = !!value;
                      commit();
                    }}
                  />
                  <span>响应顶层即数组</span>
                </label>
              ) : null}
            </div>
            <div class={cardBodyClass}>
              {fields.value.length || !isReadonly ? (
                renderList(fields.value, '')
              ) : (
                <div class={emptyClass}>暂无出参字段</div>
              )}
              {pagination.value?.listField ? (
                <div class={paginationClass}>
                  分页：行列表 {pagination.value.listField}，总数 {pagination.value.totalField || '（未标）'}
                </div>
              ) : null}
            </div>
          </section>

          {props.showBody ? (
            <section class={cardClass}>
              <div class={cardHeadClass}>
                <span class={cardTitleClass}>请求体字段</span>
                <span class={cardHintClass}>Body DTO · POST / PUT / DELETE 请求体 JSON 结构</span>
                {!isReadonly && body.value ? (
                  <label class={switchLabelClass}>
                    <ElSwitch
                      size="small"
                      modelValue={bodyIsArray.value}
                      onChange={(value: boolean | string | number) => {
                        toggleBodyArray(value);
                      }}
                    />
                    <span>请求体顶层即数组</span>
                  </label>
                ) : null}
              </div>
              <div class={cardBodyClass}>
                {body.value ? (
                  renderList(bodyList(), 'b')
                ) : isReadonly ? (
                  <div class={emptyClass}>暂无请求体字段</div>
                ) : (
                  <button type="button" class={addRowClass} onClick={addBodyField}>
                    <ElIcon size={12}>
                      <Plus />
                    </ElIcon>
                    <span>添加请求体字段</span>
                  </button>
                )}
              </div>
            </section>
          ) : null}

          {params.value.length || !isReadonly ? renderParams() : null}
        </div>
      );
    };
  },
});
