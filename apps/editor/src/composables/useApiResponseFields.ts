import { computed } from 'vue';
import { isPlainObject, payloadOfApi } from '@free-code/contract';
import { useDataStore, useEditorStore, usePageStore } from '@free-code/store';
import type { ApiRef } from '@free-code/types';
import { resolveApiPayloadData } from '@/utils/resolveApiPayloadData';

/** 行字段候选最多扫几行：够覆盖稀疏字段，又不为一条候选遍历整张表 */
const ROW_KEY_SCAN_LIMIT = 20;

/**
 * 当前选中组件所绑定接口的「返回字段」视图（数据字段 / 配置字段 / X 轴字段这类下拉共用）。
 *
 * - `payload` 样例口径：已加载数据 → mockData（样例） → 静态 data；
 * - `candidateKeys` 接口返回的顶层键优先，契约出参兜底（接口还没跑过时也能选），数组值排在前面
 *   （数据字段要的就是数组）；
 * - `dataRows` / `rowKeys` 再往下走一层：按组件当前的 `dataField` 取到数据数组，供 X 轴字段等行级下拉使用；
 * - 未绑定接口时这些值都为空，控件仍允许手填。
 */
export function useApiResponseFields(formData?: Record<string, any>) {
  const editorStore = useEditorStore();
  const pageStore = usePageStore();
  const dataStore = useDataStore();

  const apiId = computed(() => (editorStore.selectElementMap?.config?.api?.apiId as string) || '');
  const apiRef = computed<Partial<ApiRef>>(() => (editorStore.selectElementMap?.config?.api as Partial<ApiRef>) || {});
  const definition = computed(() =>
    apiId.value ? (pageStore.apis?.[apiId.value] ?? dataStore.definitions?.[apiId.value]) : undefined,
  );
  /** 与组件渲染同口径：先按字段路径切片、再跑转换规则，下拉候选才对得上组件真正拿到的数据 */
  const payload = computed<unknown>(() => {
    const raw = definition.value ? payloadOfApi(definition.value, dataStore.states?.[apiId.value]?.data) : undefined;
    return resolveApiPayloadData(raw, apiRef.value, dataStore.states);
  });
  const payloadObject = computed<Record<string, unknown> | undefined>(() =>
    isPlainObject(payload.value) ? (payload.value as Record<string, unknown>) : undefined,
  );

  const dataField = computed(() => String(formData?.dataField || '').trim());

  /** 运行时口径：返回本身是数组就用它；否则按 dataField 取字段 */
  const dataValue = computed<unknown>(() => {
    if (Array.isArray(payload.value)) return payload.value;
    if (dataField.value && payloadObject.value) return payloadObject.value[dataField.value];
    return undefined;
  });
  const dataRows = computed<any[] | undefined>(() =>
    Array.isArray(dataValue.value) ? (dataValue.value as any[]) : undefined,
  );

  /** 数据行的字段名并集（跳过嵌套对象 / 数组值，它们不能当 X 轴） */
  const rowKeys = computed<string[]>(() => {
    const keys: string[] = [];
    (dataRows.value || []).slice(0, ROW_KEY_SCAN_LIMIT).forEach((row) => {
      if (!isPlainObject(row)) return;
      Object.keys(row as Record<string, unknown>).forEach((key) => {
        const value = (row as Record<string, unknown>)[key];
        if (isPlainObject(value) || Array.isArray(value)) return;
        if (!keys.includes(key)) keys.push(key);
      });
    });
    return keys;
  });

  const candidateKeys = computed<string[]>(() => {
    const keys: string[] = [];
    const push = (key: string) => {
      const trimmed = String(key || '').trim();
      if (trimmed && !keys.includes(trimmed)) keys.push(trimmed);
    };
    const objectValue = payloadObject.value || {};
    Object.keys(objectValue)
      .filter((key) => Array.isArray(objectValue[key]))
      .forEach(push);
    Object.keys(objectValue)
      .filter((key) => !Array.isArray(objectValue[key]))
      .forEach(push);
    const responseData = definition.value?.contract?.responseData;
    if (Array.isArray(responseData)) responseData.forEach((field) => push(field.name));
    return keys;
  });

  /** 候选 + 当前值（手填过的字段即便接口里没有也要能看见、能取消） */
  const optionKeysOf = (currentValue: string, keys: string[] = candidateKeys.value): string[] => {
    const merged = [...keys];
    if (currentValue && !merged.includes(currentValue)) merged.push(currentValue);
    return merged;
  };

  return {
    apiId,
    definition,
    payload,
    payloadObject,
    dataField,
    dataValue,
    dataRows,
    rowKeys,
    candidateKeys,
    optionKeysOf,
  };
}
