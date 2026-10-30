import { defineComponent, PropType } from 'vue';
import type { SchemaType } from '@free-code/types';
import { ElColorPicker, ElInput, ElInputNumber, ElSelect, ElSwitch } from 'element-plus';
import { getValue, setValue } from '@/utils/nestedModel';

/**
 * 单个标量 prop 的静态值控件（Input/TextArea/Switch/Select/InputNumber/ColorPicker）。
 * 直绑 formData（就地 mutation，画布即时更新）。
 */
export default defineComponent({
  name: 'StaticControl',
  props: {
    item: { type: Object as PropType<SchemaType>, required: true },
    formData: { type: Object, required: true },
  },
  setup(props) {
    return () => {
      const item = props.item;
      const name = item.name;
      const bind = (value: any) => setValue(props.formData, name, value);
      const currentValue = () => getValue(props.formData, name);

      if (item.type === 'Input') {
        return <ElInput modelValue={currentValue()} onUpdate:modelValue={bind} {...item.props} />;
      }
      if (item.type === 'TextArea') {
        return <ElInput modelValue={currentValue()} onUpdate:modelValue={bind} type="textarea" {...item.props} />;
      }
      if (item.type === 'Switch') {
        return <ElSwitch modelValue={currentValue()} onUpdate:modelValue={bind} {...item.props} />;
      }
      if (item.type === 'Select') {
        // options 走 prop，其它 props（placeholder / filterable / clearable 等）原样透传给 ElSelect
        return (
          <ElSelect
            modelValue={currentValue()}
            onUpdate:modelValue={bind}
            {...item.props}
            options={item.props?.options || []}
          />
        );
      }
      if (item.type === 'InputNumber') {
        return (
          <ElInputNumber
            modelValue={currentValue()}
            onUpdate:modelValue={bind}
            controls-position="right"
            {...item.props}
          />
        );
      }
      if (item.type === 'ColorPicker') {
        return <ElColorPicker modelValue={currentValue()} onUpdate:modelValue={bind} />;
      }
      return <div />;
    };
  },
});
