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
import { computed, defineComponent, h, PropType, ref } from 'vue';
import { usePageStore } from '@free-code/store';
import { useDrag, useDrop } from 'vue3-dnd';
import { Button } from '@free-code/ui';
import { RenderIcon } from '@free-code/icons';
import { cn } from '@/utils/cn';
import { confirmDelete } from '@/utils/confirm';
import { useApiResponseFields } from '@/composables/useApiResponseFields';
import { AiInlineAssistant } from '@free-code/ai/assistant';
import { buildStructureContext, parseStructureDraft } from '@free-code/ai/drafts';
import type { StructureDraft } from '@free-code/ai/drafts';
import { STRUCTURE_SCENE } from '@free-code/ai/scenes';
import StructureScriptField from './StructureScriptField';
import EnumOptionList from './EnumOptionList';
import {
  COLUMN_KIND_OPTIONS,
  formatValuePath,
  parseValuePath,
  readColumnKind,
  writeColumnKind,
} from '@free-code/components/core';
import {
  appendChildColumn,
  columnAtPath,
  columnLabel,
  removeColumnAt,
  reorderColumnAt,
  updateColumnAt,
} from '@free-code/components/core';
import TableActionButtons from './TableActionButtons';
import ActionEditorButton from './ActionEditorButton';
import ApiArgsEditor, { apiArgsToRows, rowsToApiArgs } from '@/components/ApiArgsEditor';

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

/** 列在树里的展示名：分组列没有 field，只能靠标题 */
const headerLabel = (column: any, path: number[]) => {
  const position = path.map((index) => index + 1).join('.');
  const isGroup = Array.isArray(column.children);
  const name = String(column.title || '').trim() || String(column.field || '').trim() || '(空)';
  return `${isGroup ? '分组' : '列'}${position} · ${name}`;
};

/**
 * 列树：渲染同一层级的列。
 *
 * 与 `DraggableColumn` 互相引用（列里要渲染子列、层里要渲染列），
 * 用 `let` 先声明再赋值——render 是延迟执行的，赋值完成后才真正调用。
 */
let ColumnTree: any = null;

/** 可拖拽排序的列项；分组列内部再渲染一层 ColumnTree */
const DraggableColumn = defineComponent({
  props: {
    column: { type: Object as PropType<any>, required: true },
    path: { type: Array as PropType<number[]>, required: true },
    onReorder: { type: Function as PropType<(path: number[], from: number, to: number) => void>, required: true },
    onUpdate: {
      type: Function as PropType<(path: number[], key: string | Record<string, any>, value?: any) => void>,
      required: true,
    },
    onRemove: { type: Function as PropType<(path: number[]) => void>, required: true },
    onAddChild: { type: Function as PropType<(path: number[]) => void>, required: true },
  },
  setup(props) {
    const isGroup = () => Array.isArray(props.column.children);
    const pageStore = usePageStore();
    const apiOptions = computed(() =>
      Object.values(pageStore.apis || {}).map((api: any) => ({ value: api.id, label: api.name || api.id })),
    );
    /** 只有真正绑字段的数据列才谈得上「按值合并」 */
    const mergeable = () => {
      if (isGroup()) return false;
      const kind = readColumnKind(props.column);
      if (kind === 'actions' || kind === 'seq' || kind === 'checkbox') return false;
      return Boolean(String(props.column.field ?? '').trim());
    };
    const field = (key: string, value?: any) => props.onUpdate(props.path, key, value);

    const [collect, drag] = useDrag(() => ({
      type: 'TABLE_COLUMN',
      item: () => ({ path: [...props.path] }),
      collect: (monitor) => ({ isDragging: monitor.isDragging() }),
    }));

    const [, drop] = useDrop(() => ({
      accept: 'TABLE_COLUMN',
      hover: (item: { path: number[] }) => {
        const from = item.path;
        const to = props.path;
        // 只接受同层交换：跨层拖动语义不明确（会把整棵子树搬到别处）
        if (from.length !== to.length) return;
        if (from.slice(0, -1).join('.') !== to.slice(0, -1).join('.')) return;
        if (from[from.length - 1] === to[to.length - 1]) return;
        props.onReorder(to, from[from.length - 1], to[to.length - 1]);
        item.path = [...to];
      },
    }));

    const attachRef = (element: any) => {
      drag(drop(element));
    };

    /**
     * 切列类型：分组列的 `children` 一并处理。
     *
     * 切到分组列时保留 field（切回来时字段还在）；切离分组时把 children 置空，
     * 主组件会先确认再落库（丢子列是不可逆的）。
     */
    const changeKind = (value: string) => {
      const patch =
        value === 'group'
          ? { ...writeColumnKind(value), children: Array.isArray(props.column.children) ? props.column.children : [] }
          : { ...writeColumnKind(value), children: undefined };
      props.onUpdate(props.path, patch);
    };

    return () => (
      <ElCollapseItem
        key={props.path.join('-')}
        title={headerLabel(props.column, props.path)}
        name={props.path.join('-')}
        style={{ opacity: collect.value.isDragging ? 0.4 : 1 }}
      >
        {{
          title: () => (
            <div class="flex justify-between items-center gap-1 w-full min-w-0">
              <div ref={attachRef} class="flex items-center min-w-0 flex-1">
                <span class={DragHandleStyle}>⠿</span>
                <span class="truncate" title={headerLabel(props.column, props.path)}>
                  {headerLabel(props.column, props.path)}
                </span>
              </div>
              <Button class="mr-2 shrink-0" type="danger" plain size="small" onClick={() => props.onRemove(props.path)}>
                删除
              </Button>
            </div>
          ),
          default: () => (
            <div>
              <div class="flex flex-col">
                {/* 分组列不绑字段：字段名 / 宽度 / 排序都不生效，隐藏以免配了没反应 */}
                {isGroup() ? null : (
                  <ElFormItem class={FormItemStyle} label="字段名">
                    <ElInput
                      modelValue={props.column.field}
                      placeholder="field"
                      onUpdate:modelValue={(value: string) => field('field', value)}
                    />
                  </ElFormItem>
                )}
                {isGroup() ? null : (
                  <ElFormItem class={FormItemStyle} label="取值路径">
                    <ElInput
                      modelValue={formatValuePath(props.column.valuePath)}
                      placeholder="留空 = 用字段名；如 list.0.v"
                      onUpdate:modelValue={(value: string) => field('valuePath', parseValuePath(value))}
                    />
                  </ElFormItem>
                )}
                <ElFormItem class={FormItemStyle} label="标题">
                  <ElInput
                    modelValue={props.column.title}
                    placeholder={isGroup() ? '分组标题（多级表头的上层）' : '标题'}
                    onUpdate:modelValue={(value: string) => field('title', value)}
                  />
                </ElFormItem>
                {isGroup() ? null : (
                  <>
                    <ElFormItem class={FormItemStyle} label="宽度">
                      <ElInputNumber
                        modelValue={props.column.width}
                        controls-position="right"
                        placeholder="auto"
                        onUpdate:modelValue={(value: number | undefined) => field('width', value)}
                      />
                    </ElFormItem>
                    <ElFormItem class={FormItemStyle} label="最小宽">
                      <ElInputNumber
                        modelValue={props.column.minWidth}
                        controls-position="right"
                        placeholder="auto"
                        onUpdate:modelValue={(value: number | undefined) => field('minWidth', value)}
                      />
                    </ElFormItem>
                  </>
                )}
                <ElFormItem class={FormItemStyle} label="对齐">
                  <ElSelect
                    modelValue={props.column.align || 'left'}
                    onUpdate:modelValue={(value: string) => field('align', value)}
                  >
                    <ElOption label="左对齐" value="left" />
                    <ElOption label="居中" value="center" />
                    <ElOption label="右对齐" value="right" />
                  </ElSelect>
                </ElFormItem>
                {isGroup() ? null : (
                  <ElFormItem class={FormItemStyle} label="可排序">
                    <ElSwitch
                      modelValue={props.column.sortable}
                      onUpdate:modelValue={(value: any) => field('sortable', value)}
                    />
                  </ElFormItem>
                )}
                {mergeable() ? (
                  <ElFormItem class={FormItemStyle} label="合并同值">
                    <ElSwitch
                      modelValue={props.column.mergeSame === true}
                      onUpdate:modelValue={(value: any) => field('mergeSame', value)}
                    />
                    <div class={cn(hintClass, 'w-full')}>
                      相邻且该字段值相同的行合并成一格（用于按单元 / 期间归组的报表）。
                    </div>
                  </ElFormItem>
                ) : null}
                <ElFormItem class={FormItemStyle} label="可见">
                  {/* 未配 visible 视为可见（渲染端就是这么兜的），否则开关显示关闭、表里却有列 */}
                  <ElSwitch
                    modelValue={props.column.visible !== false}
                    onUpdate:modelValue={(value: any) => field('visible', value)}
                  />
                </ElFormItem>
                <ElFormItem class={FormItemStyle} label="固定">
                  <ElSelect
                    modelValue={props.column.fixed || ''}
                    onUpdate:modelValue={(value: string) => field('fixed', value)}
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
                      changeKind(value);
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
                      withColor={true}
                      modelValue={props.column.enumOptions || []}
                      onUpdate:modelValue={(value: any[]) => field('enumOptions', value)}
                    />
                    <div class={hintClass}>
                      {readColumnKind(props.column) === 'tag'
                        ? '原始值 → 文案 + 颜色；未命中的值原样显示。'
                        : '原始值 → 展示文案；未命中的值原样显示。'}
                    </div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'icon' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>图标映射</div>
                    <EnumOptionList
                      withIcon={true}
                      modelValue={props.column.enumOptions || []}
                      onUpdate:modelValue={(value: any[]) => field('enumOptions', value)}
                    />
                    <div class={hintClass}>
                      原始值 → 图标地址 + 文案；未命中的值原样显示。尺寸可按需在 JSON 里补 width / height。
                    </div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'select' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>选项</div>
                    <EnumOptionList
                      modelValue={props.column.enumOptions || []}
                      onUpdate:modelValue={(value: any[]) => field('enumOptions', value)}
                    />
                    <div class={hintClass}>表格开启「可编辑」时显示下拉；未开启时只显示选项文案。</div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'switch' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>开关变更</div>
                    <ElFormItem class={FormItemStyle} label="变更接口">
                      <ElSelect
                        modelValue={props.column.switchApiId || ''}
                        clearable
                        placeholder="可选：变更时先调接口"
                        onUpdate:modelValue={(value: string) => field('switchApiId', value || undefined)}
                      >
                        {apiOptions.value.map((item: any) => (
                          <ElOption key={item.value} label={item.label} value={item.value} />
                        ))}
                      </ElSelect>
                    </ElFormItem>
                    {props.column.switchApiId ? (
                      <ApiArgsEditor
                        modelValue={apiArgsToRows(props.column.switchArgs || {}, 'body')}
                        method="POST"
                        onUpdate:modelValue={(rows: any[]) => field('switchArgs', rowsToApiArgs(rows, 'body'))}
                      />
                    ) : null}
                    <div class={hintClass}>
                      接口成功才写回行字段，失败保持原值；参数里可用 $event.row / $event.value / $event.oldValue。
                    </div>
                    <div class={cn(blockTitleClass, 'mt-2')}>成功后动作</div>
                    {(props.column.switchActions?.length ? props.column.switchActions : [null]).map(
                      (action: any, actionIndex: number) => (
                        <div class="mb-1.5 flex items-center gap-1.5" key={actionIndex}>
                          <ActionEditorButton
                            action={action}
                            onSaved={(next: any) => {
                              const current = props.column.switchActions || [];
                              const nextActions = next
                                ? current.map((item: any, i: number) => (i === actionIndex ? next : item))
                                : current.filter((_: any, i: number) => i !== actionIndex);
                              field('switchActions', nextActions.length ? nextActions : undefined);
                            }}
                          />
                          {props.column.switchActions?.length > 1 ? (
                            <Button
                              size="small"
                              text
                              type="danger"
                              onClick={() =>
                                field(
                                  'switchActions',
                                  props.column.switchActions.filter((_: any, i: number) => i !== actionIndex) ||
                                    undefined,
                                )
                              }
                            >
                              移除
                            </Button>
                          ) : null}
                        </div>
                      ),
                    )}
                    <Button
                      size="small"
                      text
                      type="primary"
                      onClick={() =>
                        field('switchActions', [
                          ...(props.column.switchActions || []),
                          { type: 'refresh', params: { apiId: '' } },
                        ])
                      }
                    >
                      + 添加动作
                    </Button>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'input' || readColumnKind(props.column) === 'number' ? (
                  <ElFormItem class={FormItemStyle} label="编辑说明">
                    <div class={hintClass}>
                      表格开启「可编辑」后该列显示
                      {readColumnKind(props.column) === 'input' ? '输入框' : '数字框'}
                      ，值直接写回行字段；未开启时显示文本。
                    </div>
                  </ElFormItem>
                ) : null}

                {readColumnKind(props.column) === 'actions' ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>操作按钮</div>
                    <TableActionButtons
                      modelValue={props.column.actionButtons || []}
                      onUpdate:modelValue={(value: any[]) => field('actionButtons', value)}
                    />
                    <div class={hintClass}>字段名 / 对齐 / 列类型对操作列不再生效。</div>
                  </div>
                ) : null}

                {readColumnKind(props.column) === 'checkbox' ? (
                  <ElFormItem class={FormItemStyle} label="多选说明">
                    <div class={hintClass}>勾选结果写入「属性 → 多选结果变量」配置的页面变量（存行 id 数组）。</div>
                  </ElFormItem>
                ) : null}

                {isGroup() ? (
                  <div class={BlockStyle}>
                    <div class={blockTitleClass}>子列（多级表头）</div>
                    <div
                      class="rounded-md px-2 py-1.5"
                      style={{
                        backgroundColor: 'var(--background-color-subtle)',
                        border: '1px solid var(--border-color-light)',
                      }}
                    >
                      {props.column.children?.length ? (
                        h(ColumnTree, {
                          columns: props.column.children,
                          parentPath: props.path,
                          onReorder: props.onReorder,
                          onUpdate: props.onUpdate,
                          onRemove: props.onRemove,
                          onAddChild: props.onAddChild,
                        })
                      ) : (
                        <div class={hintClass + ' px-2 py-1'}>还没有子列，点下方按钮添加。</div>
                      )}
                    </div>
                    <div class="mt-2 flex">
                      <Button size="small" plain type="primary" onClick={() => props.onAddChild(props.path)}>
                        + 添加子列
                      </Button>
                    </div>
                    <div class={cn(hintClass, 'mt-2')}>
                      分组列只是表头上层壳：不绑字段，宽度由子列汇总。改回普通列会丢弃子列。
                    </div>
                  </div>
                ) : null}
              </div>
            </div>
          ),
        }}
      </ElCollapseItem>
    );
  },
});

/** 一层列列表；分组列的 children 也走这里，所以能无限层嵌套 */
ColumnTree = defineComponent({
  props: {
    columns: { type: Array as PropType<any[]>, required: true },
    parentPath: { type: Array as PropType<number[]>, default: () => [] },
    onReorder: { type: Function as PropType<(path: number[], from: number, to: number) => void>, required: true },
    onUpdate: {
      type: Function as PropType<(path: number[], key: string | Record<string, any>, value?: any) => void>,
      required: true,
    },
    onRemove: { type: Function as PropType<(path: number[]) => void>, required: true },
    onAddChild: { type: Function as PropType<(path: number[]) => void>, required: true },
  },
  setup(props) {
    return () => (
      // 嵌套层用紧凑样式（见 element-plus-skin.css 的 .column-tree--nested）
      <ElCollapse class={props.parentPath.length ? 'w-full column-tree--nested' : 'w-full'}>
        {props.columns.map((column: any, index: number) => (
          <DraggableColumn
            key={[...props.parentPath, index].join('-')}
            column={column}
            path={[...props.parentPath, index]}
            onReorder={props.onReorder}
            onUpdate={props.onUpdate}
            onRemove={props.onRemove}
            onAddChild={props.onAddChild}
          />
        ))}
      </ElCollapse>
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

    /**
     * 列树一律按**索引路径**操作（`[0,2]` = 第 0 列的第 2 个子列）。
     *
     * 扁平下标在父子混排时会错位——父列与它的子列算出同一个下标，
     * 改子列会把父列改掉。这里的路径口径与 `actionSlotName` 一致。
     */
    const commit = (next: any[]) => emit('update:modelValue', next);

    const handleReorder = (path: number[], from: number, to: number) => {
      commit(reorderColumnAt(props.modelValue as any[], path, from, to));
    };

    const handleAdd = () => {
      commit([...(props.modelValue as any[]), createColumn()]);
    };

    const handleAddChild = (path: number[]) => {
      commit(appendChildColumn(props.modelValue as any[], path, createColumn()));
    };

    const handleRemove = async (path: number[]) => {
      const targetColumn = columnAtPath(props.modelValue, path);
      if (!targetColumn) return;
      const isGroup = Array.isArray(targetColumn.children);
      const extra = isGroup && targetColumn.children.length ? `（连同 ${targetColumn.children.length} 个子列）` : '';
      const ok = await confirmDelete(`确定删除「${columnLabel(targetColumn)}」列${extra}吗？`);
      if (!ok) return;
      // 弹窗期间配置可能已被改动，按当前树重新定位再删
      commit(removeColumnAt(props.modelValue as any[], path));
    };

    /**
     * 改一列。
     *
     * 支持一次改多个键：列类型要同时写 `type` 与 `renderKind`，
     * 分两次调用时第二次读到的 props 还没更新（emit 是同步但 props 回流要等下一轮），
     * 会把第一次写的值整个覆盖掉——表现就是序号列 / 多选列选完不生效。
     */
    const handleUpdate = (path: number[], key: string | Record<string, any>, value?: any) => {
      const patch = typeof key === 'string' ? { [key]: value } : key;
      // 分组列被切成普通列（children 变 undefined）时，子列会丢，先确认
      const willUngroup = Object.prototype.hasOwnProperty.call(patch, 'children') && patch.children === undefined;
      if (willUngroup) {
        const current = columnAtPath(props.modelValue, path);
        if (Array.isArray(current?.children) && current.children.length) {
          ElMessageBox.confirm(
            `改回普通列会丢弃「${columnLabel(current)}」下的 ${current.children.length} 个子列，继续吗？`,
            '取消分组',
            { type: 'warning', confirmButtonText: '继续', cancelButtonText: '取消' },
          )
            .then(() => commit(updateColumnAt(props.modelValue as any[], path, patch)))
            .catch(() => undefined);
          return;
        }
      }
      commit(updateColumnAt(props.modelValue as any[], path, patch));
    };

    return () => (
      <div class="px-4 pb-2 flex flex-col items-center gap-2">
        {(props.modelValue as any[]).length ? (
          h(ColumnTree, {
            columns: props.modelValue as any[],
            parentPath: [],
            onReorder: handleReorder,
            onUpdate: handleUpdate,
            onRemove: handleRemove,
            onAddChild: handleAddChild,
          })
        ) : (
          <div class="w-full py-3 text-center text-[12px] text-foreground-secondary">还没有列，点下方按钮添加。</div>
        )}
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
