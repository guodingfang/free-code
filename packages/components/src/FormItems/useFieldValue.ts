import { computed } from 'vue';
import { cloneDeep, get, set } from 'lodash-es';
import { useVariableStore } from '@free-code/store';

/**
 * 表单项值 ↔ `vars[formItem.name]`；getConfig 用 getter 跟随 config 重绑。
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
