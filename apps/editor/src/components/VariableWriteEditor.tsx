import { computed, defineComponent, ref, watch } from 'vue';
import type { PropType } from 'vue';
import { ElDropdown, ElDropdownItem, ElDropdownMenu, ElOption, ElSelect } from 'element-plus';
import { Button } from '@free-code/ui';
import type { PageVariable, VariableWriteRule } from '@free-code/types';
import { confirmDelete } from '@/utils/confirm';

/** 页面变量类型的中文说明（下拉里标注对象类型，提示可以选到字段） */
const VAR_TYPE_LABEL: Record<string, string> = {
  string: '字符串',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

const editorClass = 'flex flex-col gap-1.5';
/** 表头与行同网格：取返回值 → 页面变量 · 变量内字段 · 删除 */
const rowGridClass = 'grid grid-cols-[minmax(0,1.1fr)_14px_140px_minmax(0,1fr)_44px] items-center gap-1.5';
const headerClass = 'text-[12px] leading-[18px] text-foreground-secondary';
const arrowClass = 'text-center text-[12px] text-foreground-disabled';
const actionsClass = 'flex items-center gap-2';
const hintClass = 'text-[12px] leading-[18px] text-foreground-secondary';
const warnClass = 'text-[12px] leading-[18px] text-[var(--el-color-warning)]';

/** 路径最后一段：`query.size` → `size`，`records[0].id` → `id` */
export const lastSegmentOf = (path: string): string => {
  const segments = (path || '').split(/[.[\]]+/).filter(Boolean);
  return segments[segments.length - 1] || '';
};

/**
 * 样例数据 / 变量默认值 → 可写入的叶子路径。
 * 对象继续下钻；数组视为叶子（整段数据一般整体写入变量，不对元素逐个匹配）。
 */
export function leafPathsOf(value: unknown, prefix = '', depth = 0, out: string[] = []): string[] {
  if (depth > 4 || value === null || typeof value !== 'object') return out;
  if (Array.isArray(value)) {
    if (prefix) out.push(prefix);
    return out;
  }
  Object.entries(value as Record<string, unknown>).forEach(([key, child]) => {
    const path = prefix ? `${prefix}.${key}` : key;
    if (child !== null && typeof child === 'object' && !Array.isArray(child)) {
      leafPathsOf(child, path, depth + 1, out);
    } else {
      out.push(path);
    }
  });
  return out;
}

/** 页面变量的字段路径（来自默认值的对象结构；标量变量返回空数组） */
export const variableShapePaths = (variable?: PageVariable | null): string[] => {
  const value = variable?.defaultValue;
  if (!value || typeof value !== 'object') return [];
  return leafPathsOf(value);
};

/** 自动创建变量时的类型 / 默认值种子：只取结构类型，不把真实响应值写进页面 JSON */
export function variableSeedOf(value: unknown): {
  type: 'string' | 'number' | 'boolean' | 'object';
  defaultValue: any;
} {
  if (Array.isArray(value)) return { type: 'object', defaultValue: [] };
  if (value !== null && typeof value === 'object') return { type: 'object', defaultValue: {} };
  if (typeof value === 'number') return { type: 'number', defaultValue: 0 };
  if (typeof value === 'boolean') return { type: 'boolean', defaultValue: false };
  return { type: 'string', defaultValue: '' };
}

/**
 * 编辑器行 → 保存用的规则：丢空变量行、trim；同一变量同一字段后写的覆盖先写的
 * （与运行时按顺序执行的结果一致，避免落库一堆互相覆盖的重复行）。
 */
export function resolveVariableWrites(rows: VariableWriteRule[] | undefined): VariableWriteRule[] {
  const map = new Map<string, VariableWriteRule>();
  (rows || []).forEach((row) => {
    const variable = (row.variable || '').trim();
    if (!variable) return;
    const source = (row.source || '').trim();
    const target = (row.target || '').trim();
    map.set(`${variable}::${target}`, { variable, ...(source ? { source } : {}), ...(target ? { target } : {}) });
  });
  return Array.from(map.values());
}

/** 按名字猜对应字段：先整路径相等，再按最后一段唯一匹配 */
const matchByName = (candidates: string[], path: string): string => {
  const trimmed = (path || '').trim();
  if (!trimmed || !candidates.length) return '';
  const exact = candidates.find((candidate) => candidate === trimmed);
  if (exact) return exact;
  const segment = lastSegmentOf(trimmed);
  if (!segment) return '';
  const bySegment = candidates.filter((candidate) => lastSegmentOf(candidate) === segment);
  return bySegment.length === 1 ? bySegment[0] : '';
};

/**
 * 「返回数据 → 页面变量」字段级映射编辑器。
 *
 * 一行 = 一条写入规则：`取返回值.路径` → `页面变量.字段`。
 * - 「取返回值」留空 = 整个 data；「变量内字段」留空 = 覆盖整个变量
 * - 选变量 / 选来源时按同名自动补一次另一侧（可再改）
 * - 「按同名补全」按所选变量默认值的字段结构批量生成行（如 obj.page / obj.pageSize）
 */
export default defineComponent({
  name: 'VariableWriteEditor',
  props: {
    modelValue: { type: Array as PropType<VariableWriteRule[]>, default: () => [] },
    /** 页面变量（目标选择 + 字段路径提示） */
    variables: { type: Array as PropType<PageVariable[]>, default: () => [] },
    /** 返回 data 里可选的字段路径（来自响应样例 / 契约） */
    sourceOptions: { type: Array as PropType<string[]>, default: () => [] },
    readonly: { type: Boolean, default: false },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    // 受控：本地镜像父级数组，任何编辑都 emit 新数组（不直接改 prop）
    const rows = ref<VariableWriteRule[]>([]);
    watch(
      () => props.modelValue,
      (value) => {
        rows.value = (value || []).map((rule) => ({ ...rule }));
      },
      { immediate: true, deep: true },
    );

    const commit = (next: VariableWriteRule[]) => {
      rows.value = next;
      emit(
        'update:modelValue',
        next.map((rule) => ({ ...rule })),
      );
    };

    const variableOf = (name: string) => props.variables.find((variable) => variable.name === name);

    const variableOptions = computed(() =>
      props.variables.map((variable) => ({
        value: variable.name,
        label: variable.type === 'object' ? `${variable.name}（对象）` : variable.name,
      })),
    );

    /** 「按同名补全」候选：对象类型，或默认值里已有对象结构 */
    const completableVariables = computed(() =>
      props.variables.filter((variable) => variable.type === 'object' || variableShapePaths(variable).length > 0),
    );

    /** 变量不存在（保存时会自动创建），行下方统一提示 */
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
    const guessSource = (target: string): string => matchByName(props.sourceOptions, target);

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
      if (!props.sourceOptions.length) {
        return '暂无响应样例：可直接输入返回字段路径（如 page、records[0].id）；留空表示整个 data。';
      }
      const shown = props.sourceOptions.slice(0, 6).join(' / ');
      return `可用返回字段：${shown}${props.sourceOptions.length > 6 ? ' 等' : ''}；留空表示整个 data。`;
    });

    return () => {
      const disabled = props.readonly;
      return (
        <div class={editorClass} data-variable-write>
          {rows.value.length ? (
            <div class={`${rowGridClass} ${headerClass}`}>
              <span>取返回值</span>
              <span />
              <span>页面变量</span>
              <span>变量内字段</span>
              <span />
            </div>
          ) : null}

          {rows.value.map((rule, index) => {
            const shapePaths = variableShapePaths(variableOf((rule.variable || '').trim()));
            return (
              <div key={index} class={rowGridClass} data-write-row={index}>
                <ElSelect
                  class="w-full"
                  modelValue={rule.source || ''}
                  clearable
                  filterable
                  allowCreate
                  disabled={disabled}
                  placeholder="整个 data"
                  onUpdate:modelValue={(value: string | undefined) => onSourceChange(index, value || '')}
                >
                  {props.sourceOptions.map((path) => (
                    <ElOption key={path} label={path} value={path} />
                  ))}
                </ElSelect>
                <span class={arrowClass}>→</span>
                <ElSelect
                  class="w-full"
                  modelValue={rule.variable || ''}
                  clearable
                  filterable
                  allowCreate
                  disabled={disabled}
                  placeholder="选择变量"
                  onUpdate:modelValue={(value: string | undefined) => onVariableChange(index, value || '')}
                >
                  {variableOptions.value.map((option) => (
                    <ElOption key={option.value} label={option.label} value={option.value} />
                  ))}
                </ElSelect>
                <ElSelect
                  class="w-full"
                  modelValue={rule.target || ''}
                  clearable
                  filterable
                  allowCreate
                  disabled={disabled}
                  placeholder="整个变量"
                  onUpdate:modelValue={(value: string | undefined) => onTargetChange(index, value || '')}
                >
                  {shapePaths.map((path) => (
                    <ElOption key={path} label={path} value={path} />
                  ))}
                </ElSelect>
                <Button size="small" text type="danger" disabled={disabled} onClick={() => removeRow(index)}>
                  删除
                </Button>
              </div>
            );
          })}

          <div class={actionsClass} data-variable-write-actions>
            <Button onClick={addRow} disabled={disabled}>
              + 添加写入
            </Button>
            {!disabled && completableVariables.value.length ? (
              <ElDropdown trigger="click" onCommand={(name: string) => fillByName(name)}>
                {{
                  default: () => (
                    <Button size="small" text type="primary" disabled={!props.sourceOptions.length}>
                      按同名补全
                    </Button>
                  ),
                  dropdown: () => (
                    <ElDropdownMenu>
                      {completableVariables.value.map((variable) => (
                        <ElDropdownItem key={variable.name} command={variable.name}>
                          {variable.name}（{VAR_TYPE_LABEL[variable.type] || variable.type}）
                        </ElDropdownItem>
                      ))}
                    </ElDropdownMenu>
                  ),
                }}
              </ElDropdown>
            ) : null}
          </div>

          <div class={hintClass}>{sourceHint.value}</div>
          {missingVariables.value.length ? (
            <div class={warnClass}>{missingVariables.value.join('、')} 不存在，保存时按返回样例自动创建。</div>
          ) : null}
        </div>
      );
    };
  },
});
