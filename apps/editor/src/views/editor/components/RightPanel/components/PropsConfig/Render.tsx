import { SchemaType } from '@free-code/types';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';
import { ElColorPicker, ElFormItem, ElInput, ElInputNumber, ElOption, ElSelect, ElSwitch } from 'element-plus';
import { Title } from '../common';
import { customRenderers } from '@/components/customRenderers';
import { getValue, setValue, toPropName } from '@/utils/nestedModel';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

export default ({ attrs, formData }: { attrs: SchemaType[]; formData: any }) => {
  if (!attrs) return null;
  if (attrs?.length === 0) return null;
  return (
    <>
      {attrs.map((item: SchemaType, index) => {
        if (!item) return;
        const key = item.key || toPropName(item.name) || item.label?.toString() + index.toString();
        let FormControl = <div></div>;
        if (item.type === 'Title') {
          return <Title label={item.label} key={key} />;
        } else if (item.type === 'Input') {
          FormControl = (
            <ElInput
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
              {...item.props}
            />
          );
        } else if (item.type === 'TextArea') {
          FormControl = (
            <ElInput
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
              type="textarea"
              {...item.props}
            />
          );
        } else if (item.type === 'Switch') {
          FormControl = (
            <ElSwitch
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
              {...item.props}
            />
          );
        } else if (item.type === 'Select') {
          FormControl = (
            <ElSelect
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
              options={item.props?.options || []}
            />
          );
        } else if (item.type === 'InputNumber') {
          FormControl = (
            <ElInputNumber
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
              controls-position="right"
              {...item.props}
            />
          );
        } else if (item.type === 'ColorPicker') {
          FormControl = (
            <ElColorPicker
              modelValue={getValue(formData, item.name)}
              onUpdate:modelValue={(val: any) => setValue(formData, item.name, val)}
            />
          );
        } else if (item.type === 'function') {
          if (item.render) return item.render(formData);
          if (item.rendererName && customRenderers[item.rendererName]) {
            return customRenderers[item.rendererName](formData);
          }
          return null;
        }
        return (
          <ElFormItem class={FormItemStyle} prop={toPropName(item.name)} key={key} label={item.label}>
            {FormControl}
          </ElFormItem>
        );
      })}
    </>
  );
};
