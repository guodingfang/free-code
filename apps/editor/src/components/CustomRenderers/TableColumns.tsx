import {
  ElButton,
  ElCollapse,
  ElCollapseItem,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElOption,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { defineComponent, PropType } from 'vue';
import { useDrag, useDrop } from 'vue3-dnd';
import { cs } from '@free-code/utils/style';
import { css } from '@emotion/css';

const FormItemStyle = css(cs.pl_x4, cs.pr_x4, cs.mb_x2);

const DragHandleStyle = css({
  cursor: 'grab',
  marginRight: '8px',
  color: '#909399',
  fontSize: '14px',
  userSelect: 'none',
  '&:active': { cursor: 'grabbing' },
});

/** 列配置项默认值 */
const createColumn = () => ({
  field: '',
  title: '',
  width: undefined,
  minWidth: undefined,
  align: 'left',
  sortable: false,
  visible: true,
  fixed: '',
  type: '',
});

const headerLabel = (col: any, index: number) => {
  const f = col.field || '(空)';
  const t = col.title || '(空)';
  return `列${index + 1} · ${f} · ${t}`;
};

/** 可拖拽排序的列项组件 —— useDrag/useDrop 在本组件 setup 中调用 */
const DraggableColumn = defineComponent({
  props: {
    column: { type: Object as PropType<any>, required: true },
    index: { type: Number, required: true },
    onReorder: { type: Function as PropType<(from: number, to: number) => void>, required: true },
    onUpdate: { type: Function as PropType<(index: number, key: string, value: any) => void>, required: true },
    onRemove: { type: Function as PropType<(index: number) => void>, required: true },
  },
  setup(props) {
    const [collect, drag] = useDrag(() => ({
      type: 'TABLE_COLUMN',
      item: () => ({ index: props.index }),
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }));

    const [, drop] = useDrop(() => ({
      accept: 'TABLE_COLUMN',
      hover: (item: { index: number }) => {
        if (item.index !== props.index) {
          props.onReorder(item.index, props.index);
          item.index = props.index; // 交换后更新拖拽源索引
        }
      },
    }));

    const attachRef = (el: any) => {
      drag(drop(el));
    };

    return () => (
      <ElCollapseItem
        key={props.index}
        title={headerLabel(props.column, props.index)}
        name={String(props.index)}
        style={{ opacity: collect.value.isDragging ? 0.4 : 1 }}
      >
        {{
          title: () => (
            <div class={css(cs.flex, cs.jc_sb, cs.ai_c, cs.wid_100)}>
              <div ref={attachRef} class={css(cs.flex, cs.ai_c)}>
                <span class={DragHandleStyle}>⠿</span>
                <span>{headerLabel(props.column, props.index)}</span>
              </div>
              <ElButton
                class={css(cs.mr_x2)}
                type="danger"
                plain
                size="small"
                onClick={() => props.onRemove(props.index)}
              >
                删除
              </ElButton>
            </div>
          ),
          default: () => (
            <div>
              <div class={cs.fd_c}>
                <ElFormItem class={FormItemStyle} label="字段名">
                  <ElInput
                    modelValue={props.column.field}
                    placeholder="field"
                    onUpdate:modelValue={(val: string) => props.onUpdate(props.index, 'field', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="标题">
                  <ElInput
                    modelValue={props.column.title}
                    placeholder="标题"
                    onUpdate:modelValue={(val: string) => props.onUpdate(props.index, 'title', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="宽度">
                  <ElInputNumber
                    modelValue={props.column.width}
                    controls-position="right"
                    placeholder="auto"
                    onUpdate:modelValue={(val: number | undefined) => props.onUpdate(props.index, 'width', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="最小宽">
                  <ElInputNumber
                    modelValue={props.column.minWidth}
                    controls-position="right"
                    placeholder="auto"
                    onUpdate:modelValue={(val: number | undefined) => props.onUpdate(props.index, 'minWidth', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="对齐">
                  <ElSelect
                    modelValue={props.column.align || 'left'}
                    onUpdate:modelValue={(val: string) => props.onUpdate(props.index, 'align', val)}
                  >
                    <ElOption label="左对齐" value="left" />
                    <ElOption label="居中" value="center" />
                    <ElOption label="右对齐" value="right" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="可排序">
                  <ElSwitch
                    modelValue={props.column.sortable}
                    onUpdate:modelValue={(val: any) => props.onUpdate(props.index, 'sortable', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="可见">
                  <ElSwitch
                    modelValue={props.column.visible}
                    onUpdate:modelValue={(val: any) => props.onUpdate(props.index, 'visible', val)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="固定">
                  <ElSelect
                    modelValue={props.column.fixed || ''}
                    onUpdate:modelValue={(val: string) => props.onUpdate(props.index, 'fixed', val)}
                  >
                    <ElOption label="不固定" value="" />
                    <ElOption label="左侧" value="left" />
                    <ElOption label="右侧" value="right" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="类型">
                  <ElSelect
                    modelValue={props.column.type || ''}
                    onUpdate:modelValue={(val: string) => props.onUpdate(props.index, 'type', val)}
                  >
                    <ElOption label="默认" value="" />
                    <ElOption label="序号" value="seq" />
                    <ElOption label="HTML" value="html" />
                  </ElSelect>
                </ElFormItem>
              </div>
            </div>
          ),
        }}
      </ElCollapseItem>
    );
  },
});

export default defineComponent({
  props: {
    modelValue: {
      type: Array,
      default: () => [],
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const handleReorder = (fromIndex: number, toIndex: number) => {
      const arr = [...(props.modelValue as any[])];
      const [moved] = arr.splice(fromIndex, 1);
      arr.splice(toIndex, 0, moved);
      emit('update:modelValue', arr);
    };

    const handleAdd = () => {
      emit('update:modelValue', [...(props.modelValue as any[]), createColumn()]);
    };

    const handleRemove = (index: number) => {
      const arr = [...(props.modelValue as any[])];
      arr.splice(index, 1);
      emit('update:modelValue', arr);
    };

    const handleUpdate = (index: number, key: string, value: any) => {
      const arr = (props.modelValue as any[]).map((col, i) => (i === index ? { ...col, [key]: value } : col));
      emit('update:modelValue', arr);
    };

    return () => (
      <div class={css(cs.px_x4, cs.pb_x2, cs.flex, cs.fd_c, cs.ai_c, cs.gap_x2)}>
        <ElCollapse class={css(cs.wid_100)}>
          {(props.modelValue as any[]).map((col, index) => (
            <DraggableColumn
              key={index}
              column={col}
              index={index}
              onReorder={handleReorder}
              onUpdate={handleUpdate}
              onRemove={handleRemove}
            />
          ))}
        </ElCollapse>
        <ElButton class={css(cs.wid_80)} type="primary" plain onClick={handleAdd}>
          + 添加列
        </ElButton>
      </div>
    );
  },
});
