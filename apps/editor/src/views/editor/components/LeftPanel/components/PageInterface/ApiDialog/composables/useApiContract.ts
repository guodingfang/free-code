import { computed, ref, type ComputedRef, type Ref } from 'vue';
import { useDataStore, usePageStore } from '@free-code/store';
import { mergeContract, payloadOfApi, scanConsumedOfApi } from '@free-code/contract';
import type { ApiContract, ApiDefinition, ContractField } from '@free-code/types';
import { leafPathsOf } from '@/components/VariableWriteEditor';
import { confirmDelete } from '@/utils/confirm';
import { clone } from '../utils';

export interface ApiContractOptions {
  data: () => ApiDefinition | null;
  toDef: () => ApiDefinition;
  isBodyMethod: () => boolean;
}

export interface ApiContractApi {
  contractDraft: Ref<ApiContract | null>;
  resetContract: () => void;
  setContract: (value: ApiContract | null) => void;
  responseSample: ComputedRef<unknown>;
  sourceOptions: ComputedRef<string[]>;
  contractFieldCount: ComputedRef<number>;
  inferSample: () => void;
  inferConsumed: () => void;
  clearContract: () => Promise<void>;
  resolveContract: () => ApiContract | undefined;
}

/** 出参契约草稿：推断（样例 / 消费反推）、清空与落库前规范化 */
export function useApiContract(options: ApiContractOptions): ApiContractApi {
  const pageStore = usePageStore();
  const dataStore = useDataStore();

  /** 出参契约草稿（仅 sourceType='api' 有效；由 ContractEditor 双向维护） */
  const contractDraft = ref<ApiContract | null>(null);

  const resetContract = () => {
    const data = options.data();
    contractDraft.value = data?.contract ? clone(data.contract) : null;
  };

  const setContract = (value: ApiContract | null) => {
    contractDraft.value = value;
  };

  const responseSample = computed<unknown>(() => {
    const definition = options.toDef();
    if (definition.sourceType !== 'api') return undefined;
    // 与契约推断同一套样例口径：运行时已加载数据 → mockData → 静态 data（已解信封）
    return payloadOfApi(definition, dataStore.states?.[definition.id]?.data);
  });

  /** 契约出参字段树 → 路径候选（对象下钻，数组 / 标量视为叶子） */
  const contractPathsOf = (fields: ContractField[] | undefined, prefix = '', depth = 0): string[] => {
    if (!fields?.length || depth > 4) return [];
    return fields.flatMap((field) => {
      const name = (field.name || '').trim();
      if (!name) return [];
      const path = prefix ? `${prefix}.${name}` : name;
      if (field.type === 'object' && field.properties?.length)
        return contractPathsOf(field.properties, path, depth + 1);
      return [path];
    });
  };

  /**
   * 「取返回值」候选：响应 data 的字段路径。
   * 样例 + 契约合并 —— 没跑过接口也能从契约里选；都为空时仍可直接手输路径。
   */
  const sourceOptions = computed<string[]>(() => {
    const paths: string[] = [];
    const push = (path: string) => {
      const trimmed = (path || '').trim();
      if (trimmed && !paths.includes(trimmed)) paths.push(trimmed);
    };
    leafPathsOf(responseSample.value).forEach(push);
    contractPathsOf(contractDraft.value?.responseData).forEach(push);
    return paths.slice(0, 200);
  });

  /** 契约推断按钮共同入口：三通道合并后回填草稿 */
  const applyMerge = (payload: unknown) => {
    const definition = options.toDef();
    if (definition.sourceType !== 'api') return;
    const consumed = scanConsumedOfApi(pageStore.elementsMap, definition.id);
    const { contract } = mergeContract({
      prev: contractDraft.value ?? undefined,
      definition,
      payload,
      consumed,
    });
    contractDraft.value = contract ?? null;
  };

  /** 从样例推断：mockData / 运行时已加载数据解信封后生成出参树 */
  const inferSample = () => {
    const definition = options.toDef();
    if (definition.sourceType !== 'api') return;
    const live = dataStore.states?.[definition.id]?.data;
    applyMerge(payloadOfApi(definition, live));
  };

  /** 从组件消费反推：扫描当前画布引用本接口的字段点，合并/标注 consumed */
  const inferConsumed = () => {
    applyMerge(undefined);
  };

  /** 一键清空契约（下次保存即不携带） */
  const clearContract = async () => {
    const ok = await confirmDelete('确定清空接口契约吗？保存接口后不可恢复。');
    if (!ok) return;
    contractDraft.value = null;
  };

  /** 契约草稿落库前规范化：空契约移除；非 body 型方法（GET）剥掉 requestBody（同 toDef 语义） */
  const resolveContract = (): ApiContract | undefined => {
    const contract = contractDraft.value;
    if (!contract) return undefined;
    const hasContent = !!(
      contract.responseData?.length ||
      contract.requestParams?.length ||
      contract.responseIsArray ||
      contract.requestBody
    );
    if (!hasContent) return undefined;
    if (!options.isBodyMethod() && contract.requestBody) {
      const stripped = clone(contract);
      delete stripped.requestBody;
      return stripped;
    }
    return contract;
  };

  const contractFieldCount = computed(() => {
    const contract = contractDraft.value;
    if (!contract) return 0;
    return (
      (contract.requestParams?.length || 0) + (contract.responseData?.length || 0) + (contract.requestBody ? 1 : 0)
    );
  });

  return {
    contractDraft,
    resetContract,
    setContract,
    responseSample,
    sourceOptions,
    contractFieldCount,
    inferSample,
    inferConsumed,
    clearContract,
    resolveContract,
  };
}
