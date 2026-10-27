import { computed, ref, watch } from 'vue';
import type { ApiContract, ContractField, ContractParam } from '@free-code/types';
import { cloneJson } from '@free-code/utils';
import { confirmDelete } from '../../General/confirm';
import { blankField, blankParam, bodyRootList, isObjectType } from '../utils';
import type { ContractDraftApi, ContractDraftOptions } from '../types';

/**
 * 契约草稿状态与全部结构操作。
 * 内部维护可编辑副本；每次结构变更 `commit()` 回传新对象（`lastEmit` 哨兵避免自触发重载）。
 */
export function useContractDraft(
  options: ContractDraftOptions,
  emit: (event: 'update:modelValue', value: ApiContract | null) => void,
): ContractDraftApi {
  /** 内部可编辑副本（结构化变更后同步回 modelValue） */
  const fields = ref<ContractField[]>([]);
  const params = ref<ContractParam[]>([]);
  const body = ref<ContractField | null>(null);
  const bodyIsArray = ref(false);
  const isArray = ref(false);
  const pagination = ref<{ listField?: string; totalField?: string } | undefined>(undefined);
  const expanded = ref<Set<string>>(new Set());

  const hasContent = computed(() => fields.value.length > 0 || params.value.length > 0 || !!body.value);

  const load = (contract: ApiContract | null | undefined) => {
    fields.value = cloneJson<ContractField[]>((contract?.responseData as ContractField[]) ?? []) as ContractField[];
    params.value = cloneJson<ContractParam[]>((contract?.requestParams as ContractParam[]) ?? []) as ContractParam[];
    body.value = contract?.requestBody ? cloneJson<ContractField>(contract.requestBody) : null;
    bodyIsArray.value = !!body.value && body.value.type === 'array';
    isArray.value = !!contract?.responseIsArray;
    pagination.value = contract?.pagination ? cloneJson(contract.pagination) : undefined;
    expanded.value = new Set();
  };

  /**
   * 自上次 commit 回传的同一对象（引用相等）回来时跳过 load——
   * 否则每次键入都会被自己的 update:modelValue 触发重载，树收起 + 输入失焦。
   * 只有调用方注入的「新对象」（如推断/重置/外部加载）才重载。
   */
  let lastEmit: unknown = undefined;
  watch(
    options.modelValue,
    (contract) => {
      if (contract === lastEmit) return;
      load(contract);
      lastEmit = contract;
    },
    { immediate: true },
  );

  /** body 顶层字段列表（null 时为空数组，供渲染/判空） */
  const bodyList = (): ContractField[] => (body.value ? bodyRootList(body.value) : []);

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
        responseData: cloneJson(fields.value),
        requestParams: params.value.length ? cloneJson(params.value) : undefined,
        ...(bodyHasFields ? { requestBody: cloneJson(bodyRoot) } : {}),
        responseIsArray: isArray.value,
        ...(pagination.value ? { pagination: cloneJson(pagination.value) } : {}),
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
    Object.assign(field, cloneJson(patch));
    commit();
  };

  const removeField = async (list: ContractField[], index: number) => {
    const targetField = list[index];
    if (!targetField) return;
    const childCount = targetField.properties?.length ?? targetField.items?.properties?.length ?? 0;
    const ok = await confirmDelete(
      childCount
        ? `确定删除字段「${targetField.name || '未命名字段'}」及其下 ${childCount} 个子字段吗？`
        : `确定删除字段「${targetField.name || '未命名字段'}」吗？`,
    );
    if (!ok) return;
    list.splice(index, 1);
    commit();
  };

  const moveField = (list: ContractField[], index: number, direction: -1 | 1) => {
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

  const addParam = () => {
    params.value.push(blankParam());
    commit();
  };

  const removeParam = async (index: number) => {
    const targetParam = params.value[index];
    if (!targetParam) return;
    const ok = await confirmDelete(`确定删除参数「${targetParam.name || `第 ${index + 1} 个参数`}」吗？`);
    if (!ok) return;
    params.value.splice(index, 1);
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

  return {
    fields,
    params,
    body,
    bodyIsArray,
    isArray,
    pagination,
    expanded,
    hasContent,
    commit,
    toggle,
    toggleType,
    setMeta,
    removeField,
    moveField,
    addChild,
    moveParam,
    addParam,
    removeParam,
    addBodyField,
    toggleBodyArray,
    bodyList,
  };
}
