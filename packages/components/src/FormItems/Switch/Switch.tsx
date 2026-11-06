import { computed, defineComponent, onMounted } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElSwitch, ElFormItem } from 'element-plus';
import { useFieldValue } from '../useFieldValue';

export default defineComponent<ComponentType & { componentRef: any; onChange?: (...args: any[]) => any }>({
  props: { ...BaseComponent.props, onChange: Function },
  setup(props) {
    const model = useFieldValue(() => props.config);
    /** 只有配置了字段名才受控；没有字段名时保持 ElSwitch 自身状态，与绑定前行为一致 */
    const bound = computed(() => Boolean(props.config?.props?.formItem?.name));
    // ElSwitch 在 modelValue 既不是 activeValue 也不是 inactiveValue 时，会在挂载阶段主动 emit；
    // 新变量的值是 undefined，直接写回会把变量改成 false。挂载前的这次 emit 一律忽略。
    let mounted = false;
    onMounted(() => {
      mounted = true;
    });
    // 未赋值时用未激活值兜底，避免 ElSwitch 输出 model-value 警告
    const switchValue = computed(() => model.value ?? props.config?.props?.inactiveValue ?? false);
    const updateFieldValue = (value: any) => {
      if (mounted) model.value = value;
    };
    // 挂载期 ElSwitch 自己也会 emit change（见上方注释），这次同样不能当成用户改值
    const handleChange = (value: any) => {
      if (mounted) props.onChange?.(value);
    };
    return () => {
      const { id, type, config } = props;
      const { formItem, ...rest } = config.props || {};
      return (
        <ElFormItem {...formItem} style={config?.style} data-id={id} data-type={type}>
          {bound.value ? (
            <ElSwitch
              {...rest}
              modelValue={switchValue.value}
              onUpdate:modelValue={updateFieldValue}
              onChange={handleChange}
            />
          ) : (
            <ElSwitch {...rest} onChange={handleChange} />
          )}
        </ElFormItem>
      );
    };
  },
});
