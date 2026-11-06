import { defineComponent } from 'vue';
import Braces from '~icons/lucide/braces';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Trash2 from '~icons/lucide/trash-2';
import type { ModuleVariable } from '@free-code/types';
import type { ModuleVariableDraft } from '@free-code/ai/drafts';
import { Button } from '@free-code/ui';
import {
  AiAssistButton,
  ClampText,
  DateTimeText,
  ListPage,
  RowActions,
  RowTitle,
  StatusTag,
  TagList,
} from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { useAiDraftEntry } from '@/composables/useAiDraftEntry';
import AiModuleVariableAssistant from './components/AiModuleVariableAssistant';
import VariableFormDialog from './components/VariableFormDialog';
import { useVariableList } from './composables/useVariableList';
import {
  STATUS_LABEL,
  STATUS_TAG,
  VALUE_TYPE_LABEL,
  VALUE_TYPE_OPTIONS,
  VALUE_TYPE_TAG,
  variableColumns,
} from './constants';
import type { VariableRowActions } from './types';
import { formatValue } from './utils';

/** 模块变量管理页（模块级变量注册中心，供编辑器「从模块导入」跨页面复用） */
export default defineComponent({
  name: 'VariableManage',
  setup() {
    const variableList = useVariableList();

    // AI 生成：先出草稿，再带着草稿打开新建表单（保存仍由用户确认）
    const ai = useAiDraftEntry<ModuleVariableDraft>();

    /** 手动新建 / 编辑要清掉 AI 草稿，否则上一次的草稿会再次预填 */
    const actions: VariableRowActions = {
      create: () => {
        ai.clearDraft();
        variableList.actions.create();
      },
      edit: (row: ModuleVariable) => {
        ai.clearDraft();
        variableList.actions.edit(row);
      },
      remove: (row: ModuleVariable) => variableList.actions.remove(row),
    };

    const handleAiApply = (draft: ModuleVariableDraft) => {
      variableList.editing.value = null;
      ai.apply(draft, () => (variableList.dialogVisible.value = true));
    };

    return () => (
      <ListPage
        title="模块变量"
        description="模块级变量注册中心，可在编辑器里跨页面「从模块导入」"
        icon={Braces}
        count={variableList.pagination.total}
        countLabel="个模块变量"
        loading={variableList.loading.value}
        query={variableList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索变量编码/名称' },
          {
            key: 'moduleIds',
            type: 'select',
            placeholder: '全部模块',
            width: 176,
            multiple: true,
            filterable: true,
            collapseTags: true,
            options: variableList.moduleOptions.value,
          },
          { key: 'valueType', type: 'select', placeholder: '全部类型', width: 144, options: VALUE_TYPE_OPTIONS },
        ]}
        search={variableList.search}
        reset={variableList.reset}
        columns={variableColumns}
        data={variableList.list.value}
        pagination={variableList.pagination}
        onPageChange={variableList.changePage}
        cellSlots={{
          name: ({ row }: any) => <RowTitle icon={Braces} title={row.name} subtitle={row.code} />,
          moduleIds: ({ row }: any) => (
            <TagList values={(row.moduleIds ?? []).map((id: string) => variableList.moduleName(id))} />
          ),
          valueType: ({ row }: any) => (
            <StatusTag value={row.valueType} labels={VALUE_TYPE_LABEL} types={VALUE_TYPE_TAG} />
          ),
          value: ({ row }: any) => (
            <span class="block max-w-full truncate font-mono text-[12px] text-foreground" title={formatValue(row)}>
              {formatValue(row)}
            </span>
          ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          description: ({ row }: any) => <ClampText value={row.description} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                { key: 'edit', label: '编辑', icon: Pencil, onClick: () => actions.edit(row) },
                { key: 'remove', label: '删除', icon: Trash2, type: 'danger', onClick: () => actions.remove(row) },
              ]}
            />
          ),
          empty: () => <EmptyState description="暂无模块变量" hint="点击「新建变量」创建，或用 AI 生成草稿" />,
        }}
      >
        {{
          actions: () => (
            <>
              <Button type="primary" onClick={() => actions.create()}>
                <Plus />
                新建变量
              </Button>
              <AiAssistButton label="AI 生成模块变量" onOpen={ai.open} />
            </>
          ),
          default: () => (
            <>
              <VariableFormDialog
                v-model={variableList.dialogVisible.value}
                variable={variableList.editing.value}
                modules={variableList.modules.value}
                draft={ai.draft.value}
                onSaved={variableList.load}
              />
              <AiModuleVariableAssistant
                modelValue={ai.visible.value}
                onUpdate:modelValue={ai.setVisible}
                anchor={ai.anchor.value}
                existing={variableList.list.value}
                modules={variableList.modules.value}
                onApply={handleAiApply}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
