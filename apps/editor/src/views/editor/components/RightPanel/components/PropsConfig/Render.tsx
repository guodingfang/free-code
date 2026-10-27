import { FormType, SchemaType } from '@free-code/types';
import { ElFormItem } from 'element-plus';
import FieldLabel from '@/components/FieldLabel';
import { Title } from '../common';
import { customRenderers } from '@/components/CustomRenderers';
import { toPropName } from '@/utils/nestedModel';
import StaticControl from './StaticControl';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

export default ({ attrs, formData }: { attrs: SchemaType[]; formData: any }) => {
  if (!attrs) return null;
  if (attrs?.length === 0) return null;
  return (
    <>
      {attrs.map((item: SchemaType, index) => {
        if (!item) return;
        const key = item.key || toPropName(item.name) || item.label?.toString() + index.toString();
        if (item.type === 'Title') {
          return <Title label={item.label} key={key} />;
        } else if (item.type === FormType.Function) {
          if (item.render) return item.render(formData);
          if (item.rendererName && customRenderers[item.rendererName]) {
            return customRenderers[item.rendererName](formData, item);
          }
          return null;
        }
        if (item.help) {
          return (
            <ElFormItem
              class={FormItemStyle}
              prop={toPropName(item.name)}
              key={key}
              v-slots={{ label: () => <FieldLabel label={item.label} help={item.help} /> }}
            >
              <StaticControl item={item} formData={formData} />
            </ElFormItem>
          );
        }
        return (
          <ElFormItem class={FormItemStyle} prop={toPropName(item.name)} key={key} label={item.label}>
            <StaticControl item={item} formData={formData} />
          </ElFormItem>
        );
      })}
    </>
  );
};
