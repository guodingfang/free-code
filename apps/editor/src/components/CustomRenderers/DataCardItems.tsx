import { ElInput } from 'element-plus';
import { FormType } from '@free-code/types';
import FieldNameSelect from './FieldNameSelect';
import { SortableRow, DragHandle } from '@/components/SortableRow';
import { Button } from '@free-code/ui';
import { Trash2 } from '@free-code/icons';
import { confirmDelete } from '@/utils/confirm';

/**
 * 数据卡片「数据项」编辑：标签文本 + 数值（FieldNameSelect：选变量或填字面量/表达式）。
 *
 * 版式：**两行一组，每项一块浅底分区**。
 * - 两行：右栏只有约 355px，标签与变量路径并排都会截断；
 * - 浅底而不是描边卡片：边框 + 背景叠在一起会把这一项抬得比同级配置重很多，
 *   只留一层 `background-subtle`，既有分区感又不抢注意力。
 *
 * 拖拽与 RowsEditor / OptionsEditor 同一套（SortableRow + DragHandle）。
 */

const listCss = 'flex flex-col gap-1.5 pb-1 pl-4 pr-4';

const toolbarCss = 'mb-1 flex items-center gap-2';

const countCss = 'ml-auto text-[11px] leading-4 tabular-nums text-foreground-secondary';

/** 项分区：浅底 + 圆角，hover 深一档，明确「这两行是一组」 */
const rowCss =
  'group flex items-start gap-1.5 rounded-lg bg-background-subtle px-2 py-2 transition-colors hover:bg-background-hover';

/** 把手固定在第一行的高度并居中：拖动热区位置稳定，不会随内容行数变化 */
const handleWrapCss = 'flex h-8 shrink-0 items-center';

const fieldsCss = 'flex min-w-0 flex-1 flex-col gap-1';

const deleteCss = 'mt-0.5 shrink-0 opacity-0 transition-opacity group-hover:opacity-100 focus-visible:opacity-100';

export default ({ formData }: { formData: any }) => {
  if (!Array.isArray(formData.dataList)) formData.dataList = [];
  const items = formData.dataList;

  const updateLabel = (index: number, value: string) => {
    items[index] = { ...items[index], label: value };
  };

  const addItem = () => {
    items.push({ label: '标签', value: '--' });
  };

  const removeItem = async (index: number) => {
    const target = items[index];
    const ok = await confirmDelete(`确定删除「${target?.label || `第 ${index + 1} 项`}」吗？`);
    if (!ok) return;
    items.splice(index, 1);
  };

  /** hover 型拖拽：每次穿越一行就交换一次，和右侧面板其余列表一致 */
  const reorder = (fromIndex: number, toIndex: number) => {
    const [moved] = items.splice(fromIndex, 1);
    items.splice(toIndex, 0, moved);
  };

  return (
    <div class={listCss}>
      <div class={toolbarCss}>
        <Button onClick={addItem}>+ 添加数据项</Button>
        <span class={countCss}>{items.length} 项</span>
      </div>

      {items.map((item: any, index: number) => (
        <SortableRow key={index} type="DATA_CARD_ITEMS" index={index} draggable onReorder={reorder}>
          {({ drag }: { drag: (element: any) => void }) => (
            <div class={rowCss}>
              <div class={handleWrapCss}>
                <DragHandle drag={drag} />
              </div>
              {/* 标签在上、值在下：右栏只有约 355px，并排会让长标签和长变量路径都显示不全 */}
              <div class={fieldsCss}>
                <ElInput
                  modelValue={item.label}
                  onUpdate:modelValue={(value: string) => updateLabel(index, value ?? '')}
                  placeholder="标签，如「持仓加权均价」"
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
              <Button
                class={deleteCss}
                size="small"
                text
                type="danger"
                icon={Trash2}
                {...{ title: '删除该项', 'aria-label': '删除该项' }}
                onClick={() => void removeItem(index)}
              />
            </div>
          )}
        </SortableRow>
      ))}
    </div>
  );
};
