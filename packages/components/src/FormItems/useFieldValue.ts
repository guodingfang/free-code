import { computed } from 'vue';
import { cloneDeep, get, set } from 'lodash-es';
import { useVariableStore } from '@free-code/store';

/**
 * 表单项值 ↔ vars[formItem.name] 双向绑定。
 * name 支持对象属性路径（如 `searchParams.name` → vars.searchParams.name），
 * 与 FieldNameSelect 的可选路径保持一致。
 * 未设置字段名（formItem.name 为空）时 get 返回 undefined、set 空操作，保证独立拖入（不在 Form 内）也安全。
 *
 * getConfig 采用 getter 形式：在 computed 内读取 props.config，
 * 使字段名随 config prop 更新而重新绑定（resolveConfig 每次重算都会产出新的 config 对象）。
 */
export function useFieldValue(getConfig: () => any) {
  const varStore = useVariableStore();
  const fieldName = computed(() => getConfig()?.props?.formItem?.name as string | undefined);
  return computed({
    get: () => {
      const name = fieldName.value;
      if (!name) return undefined;
      const value = get(varStore.values, name);
      if (value !== undefined) return value;
      // 运行时值还没同步时，从根变量的 defaultValue 里按路径取
      const rootDefinition = varStore.definitions.find(
        (item) => name === item.name || name.startsWith(`${item.name}.`),
      );
      if (!rootDefinition) return undefined;
      // 兜底值也深拷贝：直接把定义里的默认值对象交给组件，组件原地改写就会污染页面变量定义
      return cloneDeep(
        name === rootDefinition.name
          ? rootDefinition.defaultValue
          : get(rootDefinition.defaultValue, name.slice(rootDefinition.name.length + 1)),
      );
    },
    set: (value: any) => {
      if (fieldName.value) set(varStore.values, fieldName.value, value);
    },
  });
}
