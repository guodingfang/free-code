import { defineComponent, ref } from 'vue';
import { useRouter } from 'vue-router';
import { ElTag } from 'element-plus';
import FileStack from '~icons/lucide/file-stack';
import GraduationCap from '~icons/lucide/graduation-cap';
import FileText from '~icons/lucide/file-text';
import Pencil from '~icons/lucide/pencil';
import Plus from '~icons/lucide/plus';
import Rocket from '~icons/lucide/rocket';
import Settings2 from '~icons/lucide/settings-2';
import Trash2 from '~icons/lucide/trash-2';
import type { PageEnv } from '@free-code/types';
import { Button, copyText } from '@free-code/ui';
import { ListPage, DateTimeText, MutedText, RowActions, RowTitle, StatusTag } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { hasAuth } from '@/router/utils/auth';
import { openEditor } from '@/utils/open';
import { openEvalCase } from '@/views/ai-quality/tabs/activeTab';
import NewPageDialog from './components/NewPageDialog';
import PageVersionCell from './components/PageVersionCell';
import RegisterExamDialog from './components/RegisterExamDialog';
import PublishDialog from './components/PublishDialog';
import { useExamPages } from './composables/useExamPages';
import { usePageList } from './composables/usePageList';
import { STATUS_LABEL, STATUS_OPTIONS, STATUS_TAG, pageColumns } from './constants';

/** 只在 `/` 处允许断行：路径很长时折成两行，但不会从词中间切开 */
function renderPathWithBreaks(path?: string | null) {
  if (!path) return null;
  const segments = path.split('/');
  return segments.flatMap((segment, index) => (index < segments.length - 1 ? [segment, <wbr />, '/'] : [segment]));
}

export default defineComponent({
  name: 'PageManage',
  setup() {
    const router = useRouter();
    const pageList = usePageList();
    /** 哪些页面已经是题库里的题：入口要换成「查看」，不能让人重复登记（会被后端挡） */
    const examPages = useExamPages();
    /** 「登记为考题」：手搭页面也能当考题目，但要人补一句需求原文 */
    const examVisible = ref(false);
    const examTarget = ref<{ id: string; name: string }>({ id: '', name: '' });

    return () => (
      <ListPage
        title="页面管理"
        description="页面工作副本与发布版本维护，版本号即工作副本版本"
        icon={FileStack}
        count={pageList.pagination.total}
        countLabel="个页面"
        loading={pageList.loading.value}
        query={pageList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索页面名称' },
          {
            key: 'moduleId',
            type: 'select',
            placeholder: '全部模块',
            width: 180,
            filterable: true,
            options: pageList.moduleOptions?.value ?? [],
          },
          { key: 'status', type: 'select', placeholder: '全部状态', width: 144, options: STATUS_OPTIONS },
        ]}
        search={pageList.search}
        reset={pageList.reset}
        columns={pageColumns}
        data={pageList.list.value}
        pagination={pageList.pagination}
        onPageChange={pageList.changePage}
        cellSlots={{
          // 名称下挂访问路径：pageId 记不住，路径是「这个页面对外挂在哪」的唯一线索。
          // 用 <wbr> 只允许在 `/` 处断行，避免从词中间切开。
          name: ({ row }: any) => (
            <span class="flex items-start gap-2">
              <FileText class="mt-0.5 size-3.5 shrink-0 text-foreground-secondary" />
              <span class="flex min-w-0 flex-col gap-0.5">
                <span class="text-[13px] leading-4.5 text-foreground-emphasis" title={row.name}>
                  {row.name}
                </span>
                <span class="font-mono text-[11px] leading-4 text-foreground-secondary" title={row.path || undefined}>
                  {renderPathWithBreaks(row.path) ?? String(row.id)}
                </span>
              </span>
            </span>
          ),
          description: ({ row }: any) =>
            row.description ? (
              <span class="block truncate text-left text-[12px] text-foreground-secondary" title={row.description}>
                {row.description}
              </span>
            ) : (
              <MutedText />
            ),
          moduleName: ({ row }: any) =>
            row.moduleName ? (
              <ElTag size="small" type="primary">
                {row.moduleName}
              </ElTag>
            ) : (
              <MutedText />
            ),
          status: ({ row }: any) => <StatusTag value={row.status} labels={STATUS_LABEL} types={STATUS_TAG} />,
          version: ({ row }: any) => <PageVersionCell version={row.version} envs={row.envs} />,
          action: ({ row }: any) => (
            <RowActions
              actions={[
                {
                  key: 'edit',
                  label: '编辑',
                  icon: Pencil,
                  auth: 'page:update',
                  onClick: () => pageList.openEdit(row),
                },
                { key: 'config', label: '详情', icon: Settings2, onClick: () => pageList.openDetail(row) },
                {
                  // 已是一道题：给「查看」而不是「登记」（再登记会被后端 already_in_library 挡）
                  key: 'examView',
                  // 灰字会看着像「不可点」，这里必须明确是可点的入口
                  label: '已是一道题 · 查看',
                  icon: GraduationCap,
                  group: 'more',
                  title: `页面 ${row.id} 已收进题库（${examPages.caseIdOf(row.id) ?? ''}），点开看那道题`,
                  visible: Boolean(examPages.caseIdOf(row.id)),
                  onClick: () => {
                    const caseId = examPages.caseIdOf(row.id);
                    if (!caseId) return;
                    openEvalCase(caseId);
                    router.push('/admin/ai-quality');
                  },
                },
                {
                  key: 'exam',
                  label: '登记为考题',
                  icon: GraduationCap,
                  group: 'more',
                  // 只有能改这个页面的人才可能说清它的需求；跑评测另需 ai:eval:manage，后端会拦
                  auth: 'page:update',
                  visible: !examPages.caseIdOf(row.id),
                  onClick: () => {
                    examTarget.value = { id: String(row.id), name: String(row.name ?? '') };
                    examVisible.value = true;
                  },
                },
                {
                  key: 'publish',
                  label: '发布',
                  icon: Rocket,
                  type: 'success',
                  auth: 'page:publish',
                  onClick: () => pageList.openPublish(row),
                },
                {
                  key: 'remove',
                  label: '删除',
                  icon: Trash2,
                  type: 'danger',
                  group: 'more',
                  divided: true,
                  auth: 'page:delete',
                  onClick: () => pageList.remove(row),
                },
              ]}
            />
          ),
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          updatedAt: ({ row }: any) => <DateTimeText value={row.updatedAt} />,
          empty: () => (
            <EmptyState
              description="暂无页面"
              hint={hasAuth('page:create') ? '调整搜索条件，或点击「新建页面」开始创建' : '调整搜索条件后再试'}
            />
          ),
        }}
      >
        {{
          actions: () => (
            <>
              {hasAuth('page:create') ? (
                <Button type="primary" onClick={() => (pageList.newDialogVisible.value = true)}>
                  <Plus />
                  新建页面
                </Button>
              ) : null}
              {/* 回收站里只有恢复 / 彻底删除，都归 page:delete；没有删除权限进去也动不了 */}
              {hasAuth('page:delete') ? (
                <Button onClick={() => router.push('/admin/pages/trash')}>
                  <Trash2 />
                  回收站
                </Button>
              ) : null}
            </>
          ),
          default: () => (
            <>
              <NewPageDialog
                v-model={pageList.newDialogVisible.value}
                modules={pageList.modules.value}
                onCreated={(id: string) => {
                  openEditor(id);
                  pageList.load();
                }}
              />
              <RegisterExamDialog
                v-model={examVisible.value}
                pageId={examTarget.value.id}
                pageName={examTarget.value.name}
                onRegistered={() => void examPages.load()}
              />
              <PublishDialog
                modelValue={pageList.publishDialogVisible.value}
                version={pageList.publishTarget.value?.version ?? null}
                envPointers={pageList.publishPointers.value}
                loading={pageList.publishing.value}
                onUpdate:modelValue={(value: boolean) => {
                  pageList.publishDialogVisible.value = value;
                }}
                onConfirm={(env: PageEnv, version: string) => pageList.publish(env, version)}
              />
            </>
          ),
        }}
      </ListPage>
    );
  },
});
