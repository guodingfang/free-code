import { computed, ref, watch } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { PageVariable, VariableWriteRule } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';
import { matchByName, variableShapePaths } from './helpers';

/** 写入规则行与派生状态（编辑器壳与行组件共用） */
export interface VariableWritesApi {
  rows: Ref<VariableWriteRule[]>;
  disabled: ComputedRef<boolean>;
  /** 返回 data 里可选的字段路径（来自响应样例 / 契约） */
  sourceOptions: ComputedRef<string[]>;
  /** 变量下拉选项（对象类型带「（对象）」标注） */
  variableOptions: ComputedRef<{ value: string; label: string }[]>;
  /** 「按同名补全」候选：对象类型，或默认值里已有对象结构 */
  completableVariables: ComputedRef<PageVariable[]>;
  /** 变量不存在（保存时会自动创建），行下方统一提示 */
  missingVariables: ComputedRef<string[]>;
  /** 当前变量可选的字段路径 */
  shapePathsOf: (variableName: string) => string[];
  onSourceChange: (index: number, source: string) => void;
  onVariableChange: (index: number, variable: string) => void;
  onTargetChange: (index: number, target: string) => void;
  addRow: () => void;
  removeRow: (index: number) => Promise<void>;
  fillByName: (variableName: string) => void;
  sourceHint: ComputedRef<string>;
}

export interface VariableWritesOptions {
  modelValue: () => VariableWriteRule[];
  variables: () => PageVariable[];
  sourceOptions: () => string[];
  readonly: () => boolean;
  onChange: (next: VariableWriteRule[]) => void;
}

/**
 * 「返回数据 → 页面变量」写入规则：受控镜像、同名补全猜字段、按变量结构批量补全。
 */
export function useVariableWrites(options: VariableWritesOptions): VariableWritesApi {
  // 受控：本地镜像父级数组，任何编辑都 emit 新数组（不直接改 prop）
  const rows = ref<VariableWriteRule[]>([]);
  watch(
    options.modelValue,
    (value) => {
      rows.value = (value || []).map((rule) => ({ ...rule }));
    },
    { immediate: true, deep: true },
  );

  const commit = (next: VariableWriteRule[]) => {
    rows.value = next;
    options.onChange(next.map((rule) => ({ ...rule })));
  };

  const variableOf = (name: string) => options.variables().find((variable) => variable.name === name);

  const variableOptions = computed(() =>
    options.variables().map((variable) => ({
      value: variable.name,
      label: variable.type === 'object' ? `${variable.name}（对象）` : variable.name,
    })),
  );

  const completableVariables = computed(() =>
    options.variables().filter((variable) => variable.type === 'object' || variableShapePaths(variable).length > 0),
  );

  const missingVariables = computed(() => {
    const names: string[] = [];
    rows.value.forEach((rule) => {
      const name = (rule.variable || '').trim();
      if (!name || variableOf(name) || names.includes(name)) return;
      names.push(name);
    });
    return names;
  });

  const patchRow = (index: number, patch: Partial<VariableWriteRule>) => {
    commit(rows.value.map((rule, rowIndex) => (rowIndex === index ? { ...rule, ...patch } : rule)));
  };

  /** 来源 → 目标：变量结构里按同名找字段（找不到就留空 = 整个变量） */
  const guessTarget = (variableName: string, source: string): string =>
    matchByName(variableShapePaths(variableOf(variableName)), source);

  /** 目标 → 来源：响应字段里按同名找（找不到就留空 = 整个 data） */
  const guessSource = (target: string): string => matchByName(options.sourceOptions(), target);

  const onSourceChange = (index: number, source: string) => {
    const current = rows.value[index];
    const patch: Partial<VariableWriteRule> = { source };
    // 目标还空着才猜，改成别的来源时不覆盖用户已经选好的字段
    if (!(current?.target || '').trim() && (current?.variable || '').trim()) {
      const target = guessTarget(current.variable, source);
      if (target) patch.target = target;
    }
    patchRow(index, patch);
  };

  const onVariableChange = (index: number, variable: string) => {
    const current = rows.value[index];
    const patch: Partial<VariableWriteRule> = { variable };
    if (!(current?.target || '').trim()) {
      const target = guessTarget(variable, current?.source || '');
      if (target) patch.target = target;
    }
    patchRow(index, patch);
  };

  const onTargetChange = (index: number, target: string) => {
    const current = rows.value[index];
    const patch: Partial<VariableWriteRule> = { target };
    if (!(current?.source || '').trim()) {
      const source = guessSource(target);
      if (source) patch.source = source;
    }
    patchRow(index, patch);
  };

  const addRow = () => commit([...rows.value, { source: '', variable: '', target: '' }]);
  const removeRow = async (ruleIndex: number) => {
    const ok = await confirmDelete(`确定删除第 ${ruleIndex + 1} 条写入规则吗？`);
    if (!ok) return;
    commit(rows.value.filter((_, rowIndex) => rowIndex !== ruleIndex));
  };

  /** 按同名补全：把变量默认值的每个字段按名字匹配到响应字段，批量生成行 */
  const fillByName = (variableName: string) => {
    // 先清掉该变量的「整体写入」行（补全后它是多余且会互相覆盖的）
    const next = rows.value.filter(
      (rule) => !((rule.variable || '').trim() === variableName && !(rule.target || '').trim()),
    );
    const existing = new Set(next.map((rule) => `${rule.variable}::${rule.target || ''}`));
    // matched 统计「变量字段能匹配到返回值」的数量：已经配过的也算匹配，
    // 否则重复点一次补全就会多出一条整体写入行
    let matched = 0;
    variableShapePaths(variableOf(variableName)).forEach((target) => {
      const source = guessSource(target);
      if (!source) return;
      matched += 1;
      const key = `${variableName}::${target}`;
      if (existing.has(key)) return;
      existing.add(key);
      next.push({ source, variable: variableName, target });
    });
    // 一个字段都没匹配上：至少给一行整体写入，让用户手动补
    if (!matched) next.push({ source: '', variable: variableName, target: '' });
    commit(next);
  };

  const sourceHint = computed(() => {
    const paths = options.sourceOptions();
    if (!paths.length) {
      return '暂无响应样例：可直接输入返回字段路径（如 page、records[0].id）；留空表示整个 data。';
    }
    const shown = paths.slice(0, 6).join(' / ');
    return `可用返回字段：${shown}${paths.length > 6 ? ' 等' : ''}；留空表示整个 data。`;
  });

  return {
    rows,
    disabled: computed(() => options.readonly()),
    sourceOptions: computed(() => options.sourceOptions()),
    variableOptions,
    completableVariables,
    missingVariables,
    shapePathsOf: (variableName) => variableShapePaths(variableOf((variableName || '').trim())),
    onSourceChange,
    onVariableChange,
    onTargetChange,
    addRow,
    removeRow,
    fillByName,
    sourceHint,
  };
}
