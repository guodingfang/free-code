import { computed, defineComponent, type PropType } from 'vue';
import { StructureScriptEditor } from '@free-code/ui';
import { extractRows, resolveConfig } from '@free-code/components';
import { buildExpressionContext, useDataStore, useEditorStore } from '@free-code/store';
import type { StructureScriptContext } from '@free-code/utils';
import { useApiResponseFields } from '@/composables/useApiResponseFields';

type Target = 'table' | 'chart';

const HINT_OF: Record<Target, string> = {
  table:
    '按页面变量生成列：写一个表达式（如 vars.isPrice ? [...] : [...]）或函数体（return [...]）；生成结果是最终列。',
  chart:
    '按页面变量生成图表结构：写一个表达式（如 vars.isPrice ? [...] : [...]）或函数体（return [...]）；生成结果是最终结构。',
};

/**
 * 「结构脚本」在编辑器里的适配层。
 *
 * 展示与交互全部在 `@free-code/ui` 的 `StructureScriptEditor` 里；这里只做两件 ui
 * 不该知道的事：
 * 1. 从页面 store / 当前选中组件算出试运行上下文（与运行时同一口径）；
 * 2. 把保存结果写回组件配置的 `columnsScript / gridsScript`。
 *
 * 控件本身挂在「列配置」/「图表数据」区块里（TableColumns / ChartGridEditor），
 * 不再是属性面板里的独立条目。
 */
export default defineComponent({
  name: 'StructureScriptField',
  props: {
    /** 当前组件的 props（页面里的响应式对象） */
    formData: { type: Object as PropType<any>, required: true },
    target: { type: String as PropType<Target>, default: 'table' },
  },
  setup(props) {
    const dataStore = useDataStore();
    const editorStore = useEditorStore();
    const { rowKeys } = useApiResponseFields(props.formData);

    const isTable = computed(() => props.target !== 'chart');
    const sourceKey = computed(() => (isTable.value ? 'columnsScript' : 'gridsScript'));
    const enabledKey = computed(() => (isTable.value ? 'columnsScriptEnabled' : 'gridsScriptEnabled'));
    const valueKey = computed(() => (isTable.value ? 'columns' : 'grids'));

    const savedSource = computed(() => String(props.formData?.[sourceKey.value] ?? ''));
    /** 缺省视为启用：本次改动之前保存的页面没有这个键 */
    const scriptEnabled = computed(() => props.formData?.[enabledKey.value] !== false);

    /**
     * 试运行用的 props：把脚本键清空后走一遍运行时解析链（数据注入 / sourceField / transforms /
     * 表达式 / 属性绑定都会生效），拿到与画布一致的 props。resolveConfig 内部 cloneDeep，
     * 脚本改它不会碰到页面数据。
     */
    const resolvedProps = computed<Record<string, any>>(() => {
      const element = editorStore.selectElementMap;
      const config = element?.config;
      if (!element || !config) return (props.formData || {}) as Record<string, any>;
      const probe = {
        ...element,
        config: { ...config, props: { ...(config.props || {}), [sourceKey.value]: '' } },
      };
      return (resolveConfig(probe as any, dataStore).props || {}) as Record<string, any>;
    });

    /** 试运行上下文：与运行时同一口径（数据注入与表达式之后、结构脚本之前的 props） */
    const scriptContext = computed<StructureScriptContext>(() => {
      const expressionContext = buildExpressionContext(dataStore.states);
      const resolved = resolvedProps.value;
      const data = resolved.data;
      const rows = extractRows(data, String(resolved.dataField ?? '').trim());
      return {
        vars: expressionContext.vars || {},
        apis: expressionContext.apis || {},
        data,
        rows: rows ? [...rows] : undefined,
        base: Array.isArray(resolved[valueKey.value]) ? resolved[valueKey.value] : [],
        props: resolved,
      };
    });

    return () => (
      <StructureScriptEditor
        modelValue={savedSource.value}
        onUpdate:modelValue={(value: string) => {
          const previous = String(props.formData?.[sourceKey.value] ?? '');
          props.formData[sourceKey.value] = value;
          // 从「空脚本」写出新脚本 = 用户就是在启用它；已显式停用的脚本，编辑保存后仍保持停用
          if (value.trim() && !previous.trim()) props.formData[enabledKey.value] = true;
        }}
        enabled={scriptEnabled.value}
        onUpdate:enabled={(value: boolean) => {
          props.formData[enabledKey.value] = value;
        }}
        target={props.target}
        context={scriptContext.value}
        rowKeys={rowKeys.value}
        hint={HINT_OF[props.target]}
      />
    );
  },
});
