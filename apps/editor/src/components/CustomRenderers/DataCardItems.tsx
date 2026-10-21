import { ElInput } from 'element-plus';
import { css } from '@emotion/css';
import { cs } from '@free-code/utils/style';
import { FormType } from '@free-code/types';
import FieldNameSelect from './FieldNameSelect';
import { Button } from '@free-code/ui';

const listCss = css(cs.pl_x4, cs.pr_x4);

const rowCss = css({
  display: 'grid',
  gridTemplateColumns: '1fr 32px',
  gap: '8px',
  alignItems: 'start',
  marginBottom: '10px',
});

const fieldsCss = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '6px',
  minWidth: 0,
});

/** 数据卡片「数据项」编辑：标签文本 + 数值（FieldNameSelect：选变量或填字面量/表达式） */
export default ({ formData }: { formData: any }) => {
  if (!Array.isArray(formData.dataList)) formData.dataList = [];
  const items = formData.dataList;

  const updateLabel = (index: number, value: string) => {
    items[index] = { ...items[index], label: value };
  };

  return (
    <div class={listCss}>
      {items.map((item: any, index: number) => (
        <div class={rowCss} key={index}>
          <div class={fieldsCss}>
            <ElInput
              modelValue={item.label}
              onUpdate:modelValue={(value: string) => updateLabel(index, value ?? '')}
              placeholder="标签"
            />
            <FieldNameSelect
              inline
              formData={formData}
              item={{
                type: FormType.Function,
                key: `dataList-${index}-value`,
                label: '数值',
                name: ['dataList', index, 'value'],
                props: {
                  valueMode: 'expression',
                  allowLiteral: true,
                  placeholder: '选择页面变量',
                  literalPlaceholder: '数值或表达式',
                },
              }}
            />
          </div>
          <Button size="small" type="danger" onClick={() => items.splice(index, 1)}>
            ×
          </Button>
        </div>
      ))}
      <Button class={css(cs.wid_100)} type="primary" plain onClick={() => items.push({ label: '标签', value: '--' })}>
        + 添加数据项
      </Button>
    </div>
  );
};
