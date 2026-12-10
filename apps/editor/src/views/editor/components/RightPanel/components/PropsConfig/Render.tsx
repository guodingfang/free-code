import { Fragment } from 'vue';
import { FormType, SchemaType } from '@free-code/types';
import { ElFormItem } from 'element-plus';
import FieldLabel from '@/components/FieldLabel';
import { customRenderers } from '@/components/CustomRenderers';
import { buildAttrKey } from '@/utils/attrKey';
import { toPropName } from '@/utils/nestedModel';
import { CollapsibleSection } from '../common';
import StaticControl from './StaticControl';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

/** 多行控件放不进 84px 标签列旁的窄控件区，退回「标签在上」 */
const STACKED_TYPES = new Set<string>(['TextArea']);

/** 属性面板的折叠状态归属：与样式面板分开，同名分区不会互相牵连 */
const ownerOf = (ownerKey: string) => `props::${ownerKey}`;

interface RenderSection {
  /** null = 第一个 Title 之前的散项，不渲染标题也不可折叠 */
  title: SchemaType | null;
  key: string;
  items: Array<{ item: SchemaType; index: number }>;
}

/** 按 Title 把 attrs 切成若干分区；Title 之前的内容单独成一个无标题分区 */
function splitSections(attrs: SchemaType[]): RenderSection[] {
  const sections: RenderSection[] = [];
  let current: RenderSection = { title: null, key: 'head', items: [] };
  attrs.forEach((item, index) => {
    if (!item) return;
    if (item.type === 'Title') {
      if (current.items.length || current.title) sections.push(current);
      current = { title: item, key: buildAttrKey(item, index), items: [] };
      return;
    }
    current.items.push({ item, index });
  });
  if (current.items.length || current.title) sections.push(current);
  return sections.filter((section) => section.items.length > 0);
}

export default ({
  attrs,
  formData,
  ownerKey = '',
}: {
  attrs: SchemaType[];
  formData: any;
  /** 折叠状态的归属（组件类型或 'Page'）：换了组件仍各自记住 */
  ownerKey?: string;
}) => {
  if (!attrs) return null;
  if (attrs?.length === 0) return null;

  const renderControl = (item: SchemaType, index: number) => {
    const key = buildAttrKey(item, index);
    if (item.type === FormType.Function) {
      if (item.render) return item.render(formData);
      if (item.rendererName && customRenderers[item.rendererName]) {
        return customRenderers[item.rendererName](formData, item);
      }
      return null;
    }
    const stacked = STACKED_TYPES.has(String(item.type));
    return (
      <ElFormItem
        class={FormItemStyle}
        prop={toPropName(item.name)}
        key={key}
        labelPosition={stacked ? 'top' : undefined}
        labelWidth={stacked ? 'auto' : undefined}
        v-slots={{ label: () => <FieldLabel label={String(item.label ?? '')} help={item.help} /> }}
      >
        <StaticControl item={item} formData={formData} />
      </ElFormItem>
    );
  };

  return (
    <>
      {splitSections(attrs).map((section) => {
        if (!section.title) {
          return <div key={section.key}>{section.items.map(({ item, index }) => renderControl(item, index))}</div>;
        }
        const title = String(section.title.label ?? '');
        return (
          <CollapsibleSection key={section.key} title={title} ownerKey={ownerOf(ownerKey)}>
            {section.items.map(({ item, index }) => renderControl(item, index))}
          </CollapsibleSection>
        );
      })}
    </>
  );
};
