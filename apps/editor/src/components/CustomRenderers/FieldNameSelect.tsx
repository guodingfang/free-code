import { computed, defineComponent, PropType } from 'vue';
import { ElFormItem, ElInput, ElOption, ElSelect } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import type { SchemaType } from '@free-code/types';
import { usePageStore, useVariableStore } from '@free-code/store';
import { getValue, setValue } from '@/utils/nestedModel';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

/** 对象变量展开成可选属性路径的最大层数 */
const MAX_VARIABLE_DEPTH = 4;

const isPlainObject = (value: any): value is Record<string, any> =>
  value !== null && typeof value === 'object' && !Array.isArray(value);

/** 单段访问表达式：标识符用点号，其余（中文/空格/数字开头等）用括号下标，避免 vars.2 被当成小数 */
const pathSegmentExpression = (segment: string) =>
  /^[A-Za-z_$][\w$]*$/.test(segment) ? `.${segment}` : `[${JSON.stringify(segment)}]`;

/** 变量引用表达式：['searchParams','size'] → {{ vars.searchParams.size }} */
const variableExpression = (path: string[]) => `{{ vars${path.map(pathSegmentExpression).join('')} }}`;

/**
 * 展开对象变量的可引用路径（含根变量与各级属性）：
 * searchParams: { name: '', size: 10 } → searchParams / searchParams.name / searchParams.size
 * 数组与非对象值不再下钻；层数上限防止异常数据无限递归。
 */
function collectVariablePaths(rootName: string, value: any): string[][] {
  const paths: string[][] = [[rootName]];
  const walk = (current: any, path: string[], depth: number) => {
    if (depth <= 0 || !isPlainObject(current)) return;
    Object.keys(current).forEach((key) => {
      const childPath = [...path, key];
      paths.push(childPath);
      walk(current[key], childPath, depth - 1);
    });
  };
  walk(value, [rootName], MAX_VARIABLE_DEPTH);
  return paths;
}

/**
 * 属性面板「变量选择」统一控件（`rendererName: 'FieldNameSelect'`）。
 *
 * 写入路径取 `item.name`（通常就是当前属性名），写入形式由 `item.props` 决定：
 * - name 模式（默认）：值存变量名或对象属性路径，供表单项 `formItem.name` 使用；allowCreate 时新名字自动建页面变量
 * - expression 模式（`valueMode: 'expression'`）：值存 `{{ vars.xxx }}` 引用表达式，
 *   供普通组件属性在运行时经 `resolveConfig` 求值；对象变量会展开到属性级（如 `{{ vars.searchParams.size }}`）
 * - `allowLiteral: true`：变量下拉右侧再给一个字面量输入框（如分页的条数，既可选变量也可填数字）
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
    const placeholder = computed(
      () => props.item.props?.placeholder || (allowCreate.value ? '选择或输入字段名（自动创建变量）' : '选择变量'),
    );

    /**
     * 候选路径：两种模式一致，对象变量都展开到属性级。
     * name 模式的值用作 `formItem.name`（`useFieldValue` 按路径读写在 vars 里），
     * expression 模式的值拼成 `{{ vars.xxx }}`。
     */
    const options = computed(() => {
      const variablePaths: string[][] = [];
      (pageStore.variables || []).forEach((variable) => {
        // 优先取定义里的默认值结构（PageVar 面板看到的那份），默认值没有结构时再看运行时值
        const defaultValue = variable.defaultValue;
        const runtimeValue = varStore.values[variable.name];
        let shape: any;
        if (isPlainObject(defaultValue) && Object.keys(defaultValue).length) shape = defaultValue;
        else if (isPlainObject(runtimeValue) && Object.keys(runtimeValue).length) shape = runtimeValue;
        collectVariablePaths(variable.name, shape).forEach((path) => variablePaths.push(path));
      });
      return variablePaths.map((path) => ({ path, value: path.join('.'), label: path.join('.') }));
    });

    const currentValue = computed(() => getValue(props.formData, targetPath.value));
    const currentText = computed(() => {
      const value = currentValue.value;
      return value === undefined || value === null ? '' : typeof value === 'string' ? value : String(value);
    });
    /** 下拉回显：name 模式直接比值；expression 模式值必须整体等于某个变量表达式 */
    const pickedName = computed(() => {
      if (valueMode.value === 'name') return currentText.value;
      const matched = options.value.find((option) => variableExpression(option.path) === currentText.value);
      return matched?.value || '';
    });

    const writeValue = (value: string) => setValue(props.formData, targetPath.value, value);

    /** 是否是已知变量本身或它的属性路径（name 模式下手输这类值不应再建一个新变量） */
    const isKnownVariablePath = (value: string) =>
      (pageStore.variables || []).some((variable) => variable.name === value || value.startsWith(`${variable.name}.`));

    const onSelect = (value: any) => {
      const selectedValue = value ?? '';
      if (!selectedValue) {
        writeValue('');
        return;
      }
      const selectedOption = options.value.find((option) => option.value === selectedValue);
      if (selectedOption) {
        // expression 模式由路径拼出引用表达式；name 模式直接存名字
        writeValue(valueMode.value === 'expression' ? variableExpression(selectedOption.path) : selectedValue);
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

    return () => {
      const control = (
        <div style={{ display: 'flex', gap: '6px', width: '100%' }}>
          <ElSelect
            modelValue={pickedName.value}
            onUpdate:modelValue={onSelect}
            placeholder={placeholder.value}
            no-data-text="暂无页面变量"
            filterable
            allow-create={allowCreate.value}
            clearable
            default-first-option
            style={allowLiteral.value ? { flex: props.inline ? '0 0 130px' : '0 0 100px' } : { flex: 1 }}
          >
            {options.value.map((option) => (
              <ElOption key={option.value} label={option.label} value={option.value} />
            ))}
          </ElSelect>
          {allowLiteral.value ? (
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
