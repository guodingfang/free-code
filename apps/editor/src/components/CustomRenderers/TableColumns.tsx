import {
  ElCollapse,
  ElCollapseItem,
  ElFormItem,
  ElInput,
  ElInputNumber,
  ElMessage,
  ElMessageBox,
  ElOption,
  ElSelect,
  ElSwitch,
} from 'element-plus';
import { defineComponent, PropType, ref } from 'vue';
import { useDrag, useDrop } from 'vue3-dnd';
import { Button } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { confirmDelete } from '@/utils/confirm';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildStructureContext, parseStructureDraft } from '@free-code/ai/drafts';
import type { StructureDraft } from '@free-code/ai/drafts';
import { STRUCTURE_SCENE } from '@free-code/ai/scenes';
import StructureScriptField from './StructureScriptField';
import EnumOptionList from './EnumOptionList';
import { COLUMN_KIND_OPTIONS, readColumnKind, writeColumnKind } from '@free-code/components/core';
import TableActionButtons from './TableActionButtons';

const FormItemStyle = 'pl-4 pr-4 mb-2!';

const hintClass = 'mt-1 text-[11px] leading-4 text-foreground-disabled';

/** 整宽区块：不用 ElFormItem 的 84px 标签列，把宽度全留给控件 */
const BlockStyle = 'px-4 mb-2';
const blockTitleClass = 'mb-1 text-[12px] leading-4 text-foreground-secondary';

const DragHandleStyle =
  'cursor-grab mr-2 text-foreground-secondary text-[14px] select-none shrink-0 active:cursor-grabbing';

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
  enum: false,
  enumOptions: [],
  actionButtons: [],
});

const headerLabel = (column: any, index: number) => {
  const field = column.field || '(空)';
  const title = column.title || '(空)';
  return `列${index + 1} · ${field} · ${title}`;
};

/** 可拖拽排序的列项组件 —— useDrag/useDrop 在本组件 setup 中调用 */
const DraggableColumn = defineComponent({
  props: {
    column: { type: Object as PropType<any>, required: true },
    index: { type: Number, required: true },
    onReorder: { type: Function as PropType<(from: number, to: number) => void>, required: true },
    onUpdate: {
      type: Function as PropType<(index: number, key: string | Record<string, any>, value?: any) => void>,
      required: true,
    },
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

    const attachRef = (element: any) => {
      drag(drop(element));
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
            // 列标题单行 truncate（需 min-w-0），删除按钮不收缩，完整标题放 native title。
            <div class="flex justify-between items-center gap-1 w-full min-w-0">
              <div ref={attachRef} class="flex items-center min-w-0 flex-1">
                <span class={DragHandleStyle}>⠿</span>
                <span class="truncate" title={headerLabel(props.column, props.index)}>
                  {headerLabel(props.column, props.index)}
                </span>
              </div>
              <Button
                class="mr-2 shrink-0"
                type="danger"
                plain
                size="small"
                onClick={() => props.onRemove(props.index)}
              >
                删除
              </Button>
            </div>
          ),
          default: () => (
            <div>
              <div class="flex flex-col">
                <ElFormItem class={FormItemStyle} label="字段名">
                  <ElInput
                    modelValue={props.column.field}
                    placeholder="field"
                    onUpdate:modelValue={(value: string) => props.onUpdate(props.index, 'field', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="标题">
                  <ElInput
                    modelValue={props.column.title}
                    placeholder="标题"
                    onUpdate:modelValue={(value: string) => props.onUpdate(props.index, 'title', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="宽度">
                  <ElInputNumber
                    modelValue={props.column.width}
                    controls-position="right"
                    placeholder="auto"
                    onUpdate:modelValue={(value: number | undefined) => props.onUpdate(props.index, 'width', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="最小宽">
                  <ElInputNumber
                    modelValue={props.column.minWidth}
                    controls-position="right"
                    placeholder="auto"
                    onUpdate:modelValue={(value: number | undefined) => props.onUpdate(props.index, 'minWidth', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="对齐">
                  <ElSelect
                    modelValue={props.column.align || 'left'}
                    onUpdate:modelValue={(value: string) => props.onUpdate(props.index, 'align', value)}
                  >
                    <ElOption label="左对齐" value="left" />
                    <ElOption label="居中" value="center" />
                    <ElOption label="右对齐" value="right" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="可排序">
                  <ElSwitch
                    modelValue={props.column.sortable}
                    onUpdate:modelValue={(value: any) => props.onUpdate(props.index, 'sortable', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="可见">
                  <ElSwitch
                    modelValue={props.column.visible}
                    onUpdate:modelValue={(value: any) => props.onUpdate(props.index, 'visible', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="固定">
                  <ElSelect
                    modelValue={props.column.fixed || ''}
                    onUpdate:modelValue={(value: string) => props.onUpdate(props.index, 'fixed', value)}
                  >
                    <ElOption label="不固定" value="" />
                    <ElOption label="左侧" value="left" />
                    <ElOption label="右侧" value="right" />
                  </ElSelect>
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="类型">
                  <ElSelect
                    modelValue={readColumnKind(props.column)}
                    onUpdate:modelValue={(value: string) => {
                      // 一个下拉落到两个字段：type 给 vxe，renderKind 给我们自己的渲染。
                      // 必须一次写完，分两次会互相覆盖。
                      props.onUpdate(props.index, writeColumnKind(value));
                    }}
                  >
                    {COLUMN_KIND_OPTIONS.map((option) => (
                      <ElOption key={option.value} label={option.label} value={option.value} />
                    ))}
                  </ElSelect>
                </ElFormItem>

                {/* 按类型显示对应配置：不选的类型不出现，避免每列挂一堆用不上的字段 */}
                {readColumnKind(props.column) === 'enum' || readColumnKind(props.column) === 'tag' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>值映射</div>
                    <EnumOptionList
                      withColor={readColumnKind(props.column) === 'tag'}
                      modelValue={props.column.enumOptions || []}
                      onUpdate:modelValue={(value: any[]) => props.onUpdate(props.index, 'enumOptions', value)}
                    />
                    <div class={hintClass}>
                      {readColumnKind(props.column) === 'tag'
                        ? '原始值 → 文案 + 颜色；未命中的值原样显示。'
                        : '原始值 → 展示文案；未命中的值原样显示。'}
                    </div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'actions' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>操作按钮</div>
                    <TableActionButtons
                      modelValue={props.column.actionButtons || []}
                      onUpdate:modelValue={(value: any[]) => props.onUpdate(props.index, 'actionButtons', value)}
                    />
                    <div class={hintClass}>字段名 / 对齐 / 列类型对操作列不再生效。</div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'checkbox' ? (
                  <ElFormItem class={FormItemStyle} label="多选说明">
                    <div class={hintClass}>勾选结果写入「属性 → 多选结果变量」配置的页面变量（存行 id 数组）。</div>
                  </ElFormItem>
                ) : null}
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
    /** 当前组件的 props：结构脚本要读写 columnsScript，因此需要拿到完整对象 */
    formData: {
      type: Object as PropType<any>,
      default: () => ({}),
    },
  },
  emits: ['update:modelValue'],
  setup(props, { emit }) {
    const fields = useApiResponseFields(props.formData);
    const aiVisible = ref(false);
    const aiAnchor = ref<HTMLElement | null>(null);

    const hasEnabledScript = () =>
      Boolean(String(props.formData?.columnsScript || '').trim()) && props.formData?.columnsScriptEnabled !== false;

    const openAi = async (event: MouseEvent) => {
      // currentTarget 只在事件派发期间有效：await 之后再读已经是 null，
      // 助手弹框靠 anchor 定位（anchor 为空就不渲染），必须先同步取下来
      const anchor = event.currentTarget as HTMLElement | null;
      if (hasEnabledScript()) {
        try {
          await ElMessageBox.confirm(
            '当前已启用结构脚本，AI 生成的是静态列，应用后会关闭脚本（源码保留）。是否继续？',
            '结构脚本已启用',
            { type: 'warning' },
          );
        } catch {
          return;
        }
      }
      aiAnchor.value = anchor;
      aiVisible.value = true;
    };

    const knownKeys = () => (fields.rowKeys.value.length ? fields.rowKeys.value : fields.candidateKeys.value);

    const buildContext = () =>
      buildStructureContext({
        target: 'table',
        props: props.formData,
        rowKeys: fields.rowKeys.value,
        candidateKeys: fields.candidateKeys.value,
        rows: fields.dataRows.value,
        contract: fields.definition.value?.contract,
      });

    const applyDraft = (value: unknown) => {
      const draft = value as StructureDraft;
      if (!draft.columns?.length) return;
      if (hasEnabledScript()) props.formData.columnsScriptEnabled = false;
      emit('update:modelValue', draft.columns);
      if (draft.dataField !== undefined) props.formData.dataField = draft.dataField;
      ElMessage.success('已替换表格列配置');
    };

    const handleReorder = (fromIndex: number, toIndex: number) => {
      const columns = [...(props.modelValue as any[])];
      const [moved] = columns.splice(fromIndex, 1);
      columns.splice(toIndex, 0, moved);
      emit('update:modelValue', columns);
    };

    const handleAdd = () => {
      emit('update:modelValue', [...(props.modelValue as any[]), createColumn()]);
    };

    const handleRemove = async (columnIndex: number) => {
      const currentColumns = props.modelValue as any[];
      const targetColumn = currentColumns[columnIndex];
      if (!targetColumn) return;
      const ok = await confirmDelete(
        `确定删除「${targetColumn.title || targetColumn.field || `列${columnIndex + 1}`}」列吗？`,
      );
      if (!ok) return;
      // 弹窗期间列表可能已被改动，按当前列表重新定位再删
      const columns = [...(props.modelValue as any[])];
      columns.splice(columnIndex, 1);
      emit('update:modelValue', columns);
    };

    /**
     * 改一列。
     *
     * 支持一次改多个键：列类型要同时写 `type` 与 `renderKind`，
     * 分两次调用时第二次读到的 props 还没更新（emit 是同步但 props 回流要等下一轮），
     * 会把第一次写的值整个覆盖掉——表现就是序号列 / 多选列选完不生效。
     */
    const handleUpdate = (index: number, key: string | Record<string, any>, value?: any) => {
      const patch = typeof key === 'string' ? { [key]: value } : key;
      const columns = (props.modelValue as any[]).map((column, itemIndex) =>
        itemIndex === index ? { ...column, ...patch } : column,
      );
      emit('update:modelValue', columns);
    };

    return () => (
      <div class="px-4 pb-2 flex flex-col items-center gap-2">
        <ElCollapse class="w-full">
          {(props.modelValue as any[]).map((column, index) => (
            <DraggableColumn
              key={index}
              column={column}
              index={index}
              onReorder={handleReorder}
              onUpdate={handleUpdate}
              onRemove={handleRemove}
            />
          ))}
        </ElCollapse>
        <div class="flex w-4/5 gap-2">
          <Button class="flex-1" type="primary" plain onClick={handleAdd}>
            + 添加列
          </Button>
          <Button class="shrink-0" title="AI 生成列" onClick={(event: MouseEvent) => void openAi(event)}>
            <RenderIcon icon="lucide:sparkles" size={13} />
          </Button>
        </div>
        {/* 结构脚本属于「列配置」：脚本生成的就是 columns，放在列表之后最贴近它的语义 */}
        <div class="w-full">
          <StructureScriptField formData={props.formData} target="table" />
        </div>
        <AiInlineAssistant
          modelValue={aiVisible.value}
          onUpdate:modelValue={(visible: boolean) => (aiVisible.value = visible)}
          anchor={aiAnchor.value}
          title="AI 生成表格列"
          description="根据已绑定接口的样例行/契约，或一句需求，生成完整列配置；应用后会替换当前列。"
          hint="未绑定接口时只能在需求里描述字段。"
          promptPlaceholder="例如：按样例数据生成列，金额右对齐，时间列宽 180 且可排序"
          examples={[
            '按样例数据生成列，字段名用 title，金额右对齐，时间列宽 180 并支持排序',
            '只保留设备名称、状态、创建时间三列，状态居中',
          ]}
          sceneRule={STRUCTURE_SCENE}
          buildContext={buildContext}
          parse={(done) => parseStructureDraft(done, 'table', knownKeys())}
          onApply={applyDraft}
        />
      </div>
    );
  },
});
