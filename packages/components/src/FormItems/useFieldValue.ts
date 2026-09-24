import { computed } from 'vue';
import { useVariableStore } from '@free-code/store';

/**
 * 表单项值 ↔ vars[formItem.name] 双向绑定。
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
      const value = fieldName.value
        ? varStore.values[fieldName.value] ||
          varStore.definitions.find((item) => item.name === fieldName.value)?.defaultValue
        : undefined;
      return value;
    },
    set: (value: any) => {
      if (fieldName.value) varStore.setValue(fieldName.value, value);
    },
  });
}
