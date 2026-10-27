import { computed, onBeforeUnmount, onMounted, ref } from 'vue';
import type { ComputedRef, Ref } from 'vue';
import type { PageVariable, SchemaType } from '@free-code/types';
import { usePageStore, useVariableStore } from '@free-code/store';
import { getValue, setValue } from '@/utils/nestedModel';
import { variableExpression } from '../model/expressions';
import { buildVariableNode, flattenNodes, isPlainObject, MAX_VARIABLE_DEPTH } from '../model/tree';
import type { VariableTreeNode } from '../model/tree';

export interface FieldNameSelectProps {
  formData: Record<string, any>;
  item: SchemaType;
  inline: boolean;
}

/** 变量选择控件的状态与写入逻辑（控件壳与下拉面板共用） */
export interface FieldNameSelectApi {
  treeSelectRef: Ref<any>;
  treeData: ComputedRef<VariableTreeNode[]>;
  pickedValue: ComputedRef<any>;
  pickedName: ComputedRef<string>;
  currentText: ComputedRef<string>;
  placeholder: ComputedRef<string>;
  allowCreate: ComputedRef<boolean>;
  multiple: ComputedRef<boolean>;
  showLiteral: ComputedRef<boolean>;
  selectStyle: ComputedRef<Record<string, any>>;
  onSelect: (value: any) => void;
  writeValue: (value: string | string[]) => void;
}

export function useFieldNameSelect(props: FieldNameSelectProps): FieldNameSelectApi {
  const pageStore = usePageStore();
  const varStore = useVariableStore();

  /** 写入路径：优先 schema 的 name，老用法（未声明）回退到表单项字段名 */
  const targetPath = computed(() => props.item.name || ['formItem', 'name']);
  const valueMode = computed(() => (props.item.props?.valueMode === 'expression' ? 'expression' : 'name'));
  // 表达式模式没有「新建变量」语义：下拉里没有的名字不该被当成新变量
  const allowCreate = computed(() => props.item.props?.allowCreate !== false && valueMode.value === 'name');
  const allowLiteral = computed(() => props.item.props?.allowLiteral === true);
  /** 多选：值存完整路径数组（变量本身或对象属性可以混选），与单选共用同一棵树 */
  const multiple = computed(() => props.item.props?.multiple === true);
  const placeholder = computed(
    () =>
      props.item.props?.placeholder ||
      (allowCreate.value ? '选择字段（可输入新字段名）' : multiple.value ? '选择变量或属性（可多选）' : '选择变量'),
  );

  /**
   * 变量结构：优先用重置基准（`varStore.defaults`，与「重置变量」真正写回的值同源），
   * 再退回定义里的默认值 / 运行时值。基准是独立快照，不会被运行时写值污染。
   */
  const shapeOf = (variable: PageVariable): any => {
    const runtimeValue = varStore.values[variable.name];
    const candidates = Object.prototype.hasOwnProperty.call(varStore.defaults, variable.name)
      ? [varStore.defaults[variable.name], variable.defaultValue, runtimeValue]
      : [variable.defaultValue, runtimeValue];
    return candidates.find((candidate) => isPlainObject(candidate) && Object.keys(candidate).length);
  };

  /**
   * 下拉树：每个页面变量一棵子树。
   * 两种模式候选一致，对象变量都展开到属性级；父节点本身也可选。
   */
  const treeData = computed<VariableTreeNode[]>(() =>
    (pageStore.variables || []).map((variable) =>
      buildVariableNode([variable.name], shapeOf(variable), MAX_VARIABLE_DEPTH, variable.type),
    ),
  );

  /** 扁平索引：按 value 找回节点的完整 path（表达式模式拼 {{ vars.x }} 用） */
  const flatNodes = computed(() => flattenNodes(treeData.value));
  const nodeByValue = computed(() => new Map(flatNodes.value.map((node) => [node.value, node])));

  const currentValue = computed(() => getValue(props.formData, targetPath.value));
  const currentText = computed(() => {
    const value = currentValue.value;
    if (Array.isArray(value)) return '';
    return value === undefined || value === null ? '' : typeof value === 'string' ? value : String(value);
  });
  /** 多选当前值：完整路径数组（兼容存了单个字符串的旧值） */
  const currentList = computed<string[]>(() =>
    (Array.isArray(currentValue.value) ? currentValue.value : currentValue.value ? [currentValue.value] : [])
      .map((item: any) => String(item ?? ''))
      .filter(Boolean),
  );
  /** 下拉回显：name 模式直接比值；expression 模式值必须整体等于某个变量表达式 */
  const pickedName = computed(() => {
    if (multiple.value) return '';
    if (valueMode.value === 'name') return currentText.value;
    const matched = flatNodes.value.find((node) => variableExpression(node.path) === currentText.value);
    return matched?.value || '';
  });
  /** 下拉的 modelValue：单选是路径字符串，多选是路径数组 */
  const pickedValue = computed<any>(() => (multiple.value ? currentList.value : pickedName.value));

  const writeValue = (value: string | string[]) => setValue(props.formData, targetPath.value, value);

  /** 是否是已知变量本身或它的属性路径（name 模式下手输这类值不应再建一个新变量） */
  const isKnownVariablePath = (value: string) =>
    (pageStore.variables || []).some((variable) => variable.name === value || value.startsWith(`${variable.name}.`));

  const onSelect = (value: any) => {
    // 多选：值就是路径数组，原样写入（去空值）
    if (multiple.value) {
      const list = (Array.isArray(value) ? value : value ? [value] : [])
        .map((item) => String(item ?? ''))
        .filter(Boolean);
      writeValue(list);
      return;
    }
    const selectedValue = value ?? '';
    if (!selectedValue) {
      writeValue('');
      return;
    }
    const selectedNode = nodeByValue.value.get(selectedValue);
    if (selectedNode) {
      // expression 模式由路径拼出引用表达式；name 模式直接存路径
      writeValue(valueMode.value === 'expression' ? variableExpression(selectedNode.path) : selectedValue);
      return;
    }
    // expression 模式下拉不允许新建，未知值不写入（避免误清空）
    if (valueMode.value === 'expression') return;
    if (allowCreate.value && !isKnownVariablePath(selectedValue)) {
      // 手动新建的字段名 → 自动写入页面变量（type 默认 string，可在变量面板调整）
      pageStore.upsertVariable({ name: selectedValue, type: 'string', defaultValue: '', description: '' });
    }
    writeValue(selectedValue);
  };

  /**
   * 回车接管：ElTreeSelect 自带的「回车选第一项」依赖树节点的可见性状态，
   * 而该状态比输入过滤晚一拍同步 —— 回车可能选中已经不可见的节点（把过滤词写成别的字段）。
   * 这里按树自身的路径判定：完全匹配 > 唯一匹配 > （allowCreate 时）新建；多匹配保持下拉让用户继续筛。
   */
  const treeSelectRef = ref<any>();
  let selectInput: HTMLInputElement | null = null;
  const closeDropdown = () => treeSelectRef.value?.blur?.();
  const handleEnter = (event: KeyboardEvent) => {
    if (event.key !== 'Enter' || event.isComposing || event.keyCode === 229) return;
    const query = (selectInput?.value || '').trim();
    if (!query) return; // 空查询仍交给 EP 的默认行为（选中当前高亮项）
    const lower = query.toLowerCase();
    const matched = flatNodes.value.filter((node) => node.label.toLowerCase().includes(lower));
    const exact = matched.find((node) => node.label.toLowerCase() === lower);
    const target = exact || (matched.length === 1 ? matched[0] : undefined);
    // 无论选不选得中，都要拦下 EP 的回车选择（它可能选中过滤后不可见的节点）
    event.preventDefault();
    event.stopPropagation();
    // 多选：回车切换该节点的选中状态，下拉保持打开方便连续勾选；清空过滤词
    if (multiple.value) {
      if (!target) return;
      const list = currentList.value.slice();
      const index = list.indexOf(target.value);
      if (index >= 0) list.splice(index, 1);
      else list.push(target.value);
      writeValue(list);
      if (selectInput) {
        selectInput.value = '';
        selectInput.dispatchEvent(new Event('input', { bubbles: true }));
      }
      return;
    }
    if (target) {
      onSelect(target.value);
      closeDropdown();
      return;
    }
    // 没有任何匹配且允许新建：等价于点下拉里的「新建 xxx」
    if (!matched.length && allowCreate.value) {
      onSelect(query);
      closeDropdown();
    }
  };

  onMounted(() => {
    const root = treeSelectRef.value?.$el as HTMLElement | undefined;
    selectInput = root?.querySelector('input') ?? null;
    selectInput?.addEventListener('keydown', handleEnter, true);
  });
  onBeforeUnmount(() => selectInput?.removeEventListener('keydown', handleEnter, true));

  // 选了变量就不再需要字面量输入框（值已经是 {{ vars.x }}）；清空变量后重新出现。多选没有字面量输入
  const showLiteral = computed(() => allowLiteral.value && !multiple.value && !pickedName.value);
  const selectStyle = computed<Record<string, any>>(() =>
    allowLiteral.value && !multiple.value && !pickedName.value
      ? { flex: props.inline ? '0 0 130px' : '0 0 100px', minWidth: 0 }
      : { flex: 1, minWidth: 0 },
  );

  return {
    treeSelectRef,
    treeData,
    pickedValue,
    pickedName,
    currentText,
    placeholder,
    allowCreate,
    multiple,
    showLiteral,
    selectStyle,
    onSelect,
    writeValue,
  };
}
