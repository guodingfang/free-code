import { computed } from 'vue';
import { useVariableStore } from '@free-code/store';

/**
 * 表单项值 ↔ vars[formItem.name] 双向绑定。
 * 未设置字段名（formItem.name 为空）时 get 返回 undefined、set 空操作，保证独立拖入（不在 Form 内）也安全。
 */
export function useFieldValue(config: any) {
  const varStore = useVariableStore();
  const fieldName = computed(() => config?.props?.formItem?.name as string | undefined);
  return computed({
    get: () => (fieldName.value ? varStore.values[fieldName.value] : undefined),
    set: (v: any) => {
      if (fieldName.value) varStore.setValue(fieldName.value, v);
    },
  });
}
