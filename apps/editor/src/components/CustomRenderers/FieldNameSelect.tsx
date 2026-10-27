import { computed, defineComponent, onBeforeUnmount, onMounted, PropType, ref } from 'vue';
import { ElFormItem, ElInput, ElTreeSelect } from 'element-plus';
import type { PageVariable, SchemaType } from '@free-code/types';
import { usePageStore, useVariableStore } from '@free-code/store';
import { getValue, setValue } from '@/utils/nestedModel';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

/** 对象变量展开成可选属性路径的最大层数 */
const MAX_VARIABLE_DEPTH = 4;

const TYPE_LABEL: Record<string, string> = {
  string: '文本',
  number: '数字',
  boolean: '布尔',
  object: '对象',
};

const isPlainObject = (value: any): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** 单段访问表达式：标识符用点号，其余（中文/空格/数字开头等）用括号下标，避免 vars.2 被当成小数 */
const pathSegmentExpression = (segment: string) =>
  /^[A-Za-z_$][\w$]*$/.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`;

/** 变量引用表达式：['searchParams','size'] → {{ vars.searchParams.size }} */
const variableExpression = (path: string[]) => `{{ vars${path.map(pathSegmentExpression).join('')} }}`;

/**
 * 变量树节点：根节点是变量本身，children 是它的对象属性（数组与非对象值不再下钻）。
 * value / label 都取完整点号路径（label 供选中回显与默认过滤，value 是真正落库的值）。
 */
interface VariableTreeNode {
  value: string;
  label: string;
  path: string[];
  /** 仅根节点：变量类型，用于下拉里标注「对象 / 数字 …」 */
  type?: string;
  children?: VariableTreeNode[];
}

function buildVariableNode(path: string[], shape: any, depth: number, type?: string): VariableTreeNode {
  const value = path.join('.');
  const node: VariableTreeNode = { value, label: value, path, ...(type ? { type } : {}) };
  if (depth <= 0 || !isPlainObject(shape)) return node;
  const children = Object.keys(shape).map((key) => buildVariableNode([...path, key], shape[key], depth - 1));
  if (children.length) node.children = children;
  return node;
}

function flattenNodes(nodes: VariableTreeNode[], out: VariableTreeNode[] = []): VariableTreeNode[] {
  nodes.forEach((node) => {
    out.push(node);
    if (node.children?.length) flattenNodes(node.children, out);
  });
  return out;
}

/**
 * 属性面板「变量选择」统一控件（`rendererName: 'FieldNameSelect'`）。
 *
 * 写入路径取 `item.name`（通常就是当前属性名），写入形式由 `item.props` 决定：
 * - name 模式（默认）：值存变量名或对象属性路径，供表单项 `formItem.name` 使用；allowCreate 时新名字自动建页面变量
 * - expression 模式（`valueMode: 'expression'`）：值存 `{{ vars.xxx }}` 引用表达式，
 *   供普通组件属性在运行时经 `resolveConfig` 求值；对象变量会展开到属性级（如 `{{ vars.searchParams.size }}`）
 * - `allowLiteral: true`：变量下拉右侧再给一个字面量输入框（如分页的条数，既可选变量也可填数字）
 * - `multiple: true`：多选（带勾选框），值存完整路径数组，供「一次重置多个变量/属性」这类场景
 *
 * 下拉是树结构：变量为根、对象字段逐层展开，父节点也可直接选中（checkStrictly）；
 * 输入框与过滤仍按完整路径工作，所以选中后显示的是 `searchParams.size` 这样无歧义的值。
 */
export default defineComponent({
  name: 'FieldNameSelect',
  props: {
    formData: {
      type: Object,
      default: () => ({}),
    },
    item: {
      type: Object as PropType<SchemaType>,
      required: true,
    },
    /** 去掉 ElFormItem 外壳，供表格行/数组项等自定义渲染器内嵌使用 */
    inline: {
      type: Boolean,
      default: false,
    },
  },
  setup(props) {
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

    return () => {
      // 选了变量就不再需要字面量输入框（值已经是 {{ vars.x }}）；清空变量后重新出现。多选没有字面量输入
      const showLiteral = allowLiteral.value && !multiple.value && !pickedName.value;
      const selectStyle =
        allowLiteral.value && !multiple.value && !pickedName.value
          ? { flex: props.inline ? '0 0 130px' : '0 0 100px', minWidth: 0 }
          : { flex: 1, minWidth: 0 };
      const control = (
        <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
          <ElTreeSelect
            ref={treeSelectRef}
            {...{ modelValue: pickedValue.value, 'onUpdate:modelValue': onSelect }}
            data={treeData.value}
            node-key="value"
            props={{ label: 'label', children: 'children' }}
            // 全部节点渲染：选中值对应的节点在缓存里，回显标签不依赖展开状态
            render-after-expand={false}
            default-expand-all
            // 允许选父节点（变量本身）：EP 单选树默认只让叶子可选中，父节点点击只是展开。
            // checkStrictly 打开后任意层级都能选中；展开改由节点前的箭头负责。
            checkStrictly
            // 多选：带勾选框；勾选父节点不会顺带勾子节点（checkStrictly），标签折叠成「已选 N 项」
            multiple={multiple.value}
            show-checkbox={multiple.value}
            check-on-click-node={multiple.value}
            collapse-tags={multiple.value}
            collapse-tags-tooltip={multiple.value}
            placeholder={placeholder.value}
            no-data-text="暂无页面变量"
            filterable
            allow-create={allowCreate.value}
            clearable
            style={selectStyle}
            v-slots={{
              // 行内只显示字段名（层级由缩进表达），根节点补一个变量类型提示；
              // label 仍是完整路径，过滤与选中回显不受影响。
              default: ({ data }: { data: VariableTreeNode }) => (
                <span class="inline-flex min-w-0 items-center gap-1.5" data-variable-path={data.value}>
                  <span class="truncate">{data.path[data.path.length - 1]}</span>
                  {data.type ? (
                    <span class="shrink-0 text-[11px] text-foreground-secondary">
                      {TYPE_LABEL[data.type] || data.type}
                    </span>
                  ) : null}
                </span>
              ),
            }}
          />
          {showLiteral ? (
            <ElInput
              modelValue={currentText.value}
              onUpdate:modelValue={(value: string) => writeValue(value ?? '')}
              placeholder={props.item.props?.literalPlaceholder}
              style={{ flex: 1, minWidth: 0 }}
            />
          ) : null}
        </div>
      );
      if (props.inline) return control;
      return (
        <ElFormItem class={FormItemStyle} label={props.item.label || '字段'}>
          {control}
        </ElFormItem>
      );
    };
  },
});
