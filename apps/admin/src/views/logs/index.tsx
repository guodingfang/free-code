import { defineComponent } from 'vue';
import { ElTag } from 'element-plus';
import ScrollText from '~icons/lucide/scroll-text';
import type { LogItem } from '@free-code/types';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { getLogListApi } from '@/api';
import { ClampText, DateTimeText, ListPage, useListQuery } from '@/components/list';
import EmptyState from '@/components/EmptyState';
import { ACTION_GROUPS, ACTION_LABEL, TARGET_LABEL, actionTagType } from './constants';

const operatorAvatarClass =
  'flex size-6 shrink-0 items-center justify-center rounded-full bg-primary/10 text-[11px] font-semibold uppercase text-primary';
const operatorNameClass = 'truncate text-[13px] font-medium leading-5 text-foreground-emphasis';
const targetNameClass = 'block truncate text-[12px] leading-4 text-foreground';
const monoTextClass = 'block max-w-full truncate font-mono text-[11px] leading-4 text-foreground-secondary';
const targetIdClass = 'mt-0.5 block max-w-full truncate font-mono text-[11px] leading-4 text-foreground-secondary';

const columns: ITableColumn[] = [
  { field: 'operator', title: '操作人', width: 140, align: 'left', slots: { default: 'operator' } },
  { field: 'action', title: '操作', width: 170, align: 'left', slots: { default: 'action' } },
  { field: 'targetType', title: '对象', minWidth: 200, align: 'left', slots: { default: 'targetType' } },
  { field: 'detail', title: '详情', minWidth: 300, align: 'left', slots: { default: 'detail' } },
  { field: 'ip', title: 'IP', width: 130, align: 'left', slots: { default: 'ip' } },
  { field: 'createdAt', title: '操作时间', width: 150, slots: { default: 'createdAt' } },
];

/** 操作日志（只读审计流水）：后端已对 detail 里的 token / 密码打码 */
export default defineComponent({
  name: 'LogManage',
  setup() {
    const logList = useListQuery<LogItem, { keyword: string; action: string }>({
      fetcher: (params) => getLogListApi(params),
      initialQuery: () => ({ keyword: '', action: '' }),
      pageSize: 20,
    });

    const initialOf = (operator?: string | null) => (operator || '?').trim().charAt(0) || '?';
    const actionLabelOf = (row: LogItem) => ACTION_LABEL[row.action] || row.actionLabel || row.action;

    return () => (
      <ListPage
        title="操作日志"
        description="谁在何时对页面、文档等对象做了什么；详情里的敏感字段已由后端打码"
        icon={ScrollText}
        count={logList.pagination.total}
        countLabel="条日志"
        loading={logList.loading.value}
        query={logList.query}
        filters={[
          { key: 'keyword', placeholder: '搜索操作人 / 对象 / 详情' },
          {
            key: 'action',
            type: 'select',
            placeholder: '全部动作',
            width: 176,
            filterable: true,
            groups: ACTION_GROUPS,
          },
        ]}
        search={logList.search}
        reset={logList.reset}
        columns={columns}
        data={logList.list.value}
        pageSizes={[20, 50, 100]}
        pagination={logList.pagination}
        onPageChange={logList.changePage}
        cellSlots={{
          operator: ({ row }: any) => (
            <span class="flex min-w-0 items-center gap-2">
              <span class={operatorAvatarClass}>{initialOf(row.operator)}</span>
              <span class={operatorNameClass} title={row.operator}>
                {row.operator || '—'}
              </span>
            </span>
          ),
          action: ({ row }: any) => (
            <span title={row.action}>
              <ElTag size="small" type={actionTagType(row.action)}>
                {actionLabelOf(row)}
              </ElTag>
            </span>
          ),
          targetType: ({ row }: any) => (
            <span class="block min-w-0">
              <span class={targetNameClass}>{TARGET_LABEL[row.targetType] || row.targetType || '—'}</span>
              {row.targetId ? (
                <span class={targetIdClass} title={row.targetId}>
                  {row.targetId}
                </span>
              ) : null}
            </span>
          ),
          detail: ({ row }: any) => <ClampText value={row.detail} />,
          ip: ({ row }: any) => <span class={monoTextClass}>{row.ip || '—'}</span>,
          createdAt: ({ row }: any) => <DateTimeText value={row.createdAt} />,
          empty: () => <EmptyState description="暂无操作日志" hint="页面、文档的保存 / 发布 / 权限变更会记录在这里" />,
        }}
      />
    );
  },
});
