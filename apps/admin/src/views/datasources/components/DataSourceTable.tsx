import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElSpace, ElTag, ElTooltip } from 'element-plus';
import Plus from '~icons/lucide/plus';
import Pencil from '~icons/lucide/pencil';
import Trash2 from '~icons/lucide/trash-2';
import type { DataSource } from '@free-code/types';
import { RenderIcon } from '@free-code/icons';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Button, Pagination } from '@free-code/ui';
import { SOURCE_TYPE_LABEL, SOURCE_TYPE_TAG, STATUS_LABEL, STATUS_TAG, dataSourceColumns } from '../constants';
import { descriptionTextClass, moduleTagListClass } from '../styles';
import type { DataSourceRowActions } from '../types';

/** 数据源表格：类型 / 模块 / 状态列 + 底部分页 */
export default defineComponent({
  name: 'DataSourceTable',
  props: {
    rows: { type: Array as PropType<DataSource[]>, required: true },
    loading: { type: Boolean, default: false },
    pagination: {
      type: Object as PropType<{ page: number; total: number; pageSize: number }>,
      required: true,
    },
    actions: { type: Object as PropType<DataSourceRowActions>, required: true },
    moduleName: { type: Function as PropType<(id?: string | null) => string>, required: true },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, required: true },
    /** 点「AI 生成」时把触发元素传出去，助手面板贴着它展开 */
    onAiGenerate: { type: Function as PropType<(event: MouseEvent) => void>, default: undefined },
  },
  setup(props) {
    return () => (
      <VxeGridWrap columns={dataSourceColumns} data={props.rows} loading={props.loading} autoHeight>
        {{
          'grid-header': () => (
            <div class="flex w-full items-center gap-2">
              <div class="text-[12px] text-foreground-secondary">共 {props.pagination.total} 个数据源</div>
              <div class="flex-1" />
              <Button type="primary" onClick={() => props.actions.create()}>
                <Plus />
                新建数据源
              </Button>
              {props.onAiGenerate ? (
                <ElTooltip content="AI 生成数据源" placement="top">
                  <Button onClick={(event: MouseEvent) => props.onAiGenerate?.(event)}>
                    <RenderIcon icon="lucide:sparkles" size={13} />
                  </Button>
                </ElTooltip>
              ) : null}
            </div>
          ),
          'grid-footer': () => (
            <Pagination
              modelValue={props.pagination}
              pageSizes={[10, 20, 50]}
              layout="total, sizes, prev, pager, next, jumper"
              onChange={(page: number, pageSize: number) => props.onPageChange(page, pageSize)}
            />
          ),
          default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
            <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
              {{
                sourceType: ({ row }: any) => (
                  <ElTag size="small" type={SOURCE_TYPE_TAG[row.sourceType] || 'info'}>
                    {SOURCE_TYPE_LABEL[row.sourceType] || row.sourceType}
                  </ElTag>
                ),
                moduleIds: ({ row }: any) =>
                  row.moduleIds?.length ? (
                    <div class={moduleTagListClass}>
                      {row.moduleIds.map((id: string) => (
                        <ElTag key={id} size="small" type="primary">
                          {props.moduleName(id)}
                        </ElTag>
                      ))}
                    </div>
                  ) : (
                    <span>—</span>
                  ),
                status: ({ row }: any) => (
                  <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                    {STATUS_LABEL[row.status] || row.status}
                  </ElTag>
                ),
                description: ({ row }: any) => <span class={descriptionTextClass}>{row.description || '—'}</span>,
                action: ({ row }: any) => (
                  <ElSpace>
                    <Button size="small" link type="primary" onClick={() => props.actions.edit(row)}>
                      <Pencil />
                      编辑
                    </Button>
                    <Button size="small" link type="danger" onClick={() => props.actions.remove(row)}>
                      <Trash2 />
                      删除
                    </Button>
                  </ElSpace>
                ),
              }}
            </TableGrid>
          ),
        }}
      </VxeGridWrap>
    );
  },
});
