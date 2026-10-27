import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElSpace, ElTag } from 'element-plus';
import { Plus } from '@element-plus/icons-vue';
import type { ModuleVariable } from '@free-code/types';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Pagination } from '@free-code/ui';
import { STATUS_LABEL, STATUS_TAG, VALUE_TYPE_LABEL, VALUE_TYPE_TAG, variableColumns } from '../constants';
import { descriptionTextClass, moduleTagListClass, valueTextClass } from '../styles';
import type { VariableRowActions } from '../types';
import { formatValue } from '../utils';

/** 模块变量表格：默认值 / 类型 / 状态列 + 底部分页 */
export default defineComponent({
  name: 'VariableTable',
  props: {
    rows: { type: Array as PropType<ModuleVariable[]>, required: true },
    loading: { type: Boolean, default: false },
    pagination: {
      type: Object as PropType<{ page: number; total: number; pageSize: number }>,
      required: true,
    },
    actions: { type: Object as PropType<VariableRowActions>, required: true },
    moduleName: { type: Function as PropType<(id?: string | null) => string>, required: true },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, required: true },
  },
  setup(props) {
    return () => (
      <VxeGridWrap columns={variableColumns} data={props.rows} loading={props.loading} autoHeight>
        {{
          'grid-header': () => (
            <ElButton type="primary" onClick={() => props.actions.create()}>
              <Plus />
              新建变量
            </ElButton>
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
                valueType: ({ row }: any) => (
                  <ElTag size="small" type={VALUE_TYPE_TAG[row.valueType] || 'info'}>
                    {VALUE_TYPE_LABEL[row.valueType] || row.valueType}
                  </ElTag>
                ),
                value: ({ row }: any) => <span class={valueTextClass}>{formatValue(row)}</span>,
                status: ({ row }: any) => (
                  <ElTag size="small" type={STATUS_TAG[row.status] || 'info'}>
                    {STATUS_LABEL[row.status] || row.status}
                  </ElTag>
                ),
                description: ({ row }: any) => <span class={descriptionTextClass}>{row.description || '—'}</span>,
                action: ({ row }: any) => (
                  <ElSpace>
                    <ElButton size="small" link type="primary" onClick={() => props.actions.edit(row)}>
                      编辑
                    </ElButton>
                    <ElButton size="small" link type="danger" onClick={() => props.actions.remove(row)}>
                      删除
                    </ElButton>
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
