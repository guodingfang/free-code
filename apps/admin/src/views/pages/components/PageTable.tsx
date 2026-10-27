import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElSpace, ElTag } from 'element-plus';
import type { PageMeta } from '@free-code/types';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Pagination } from '@free-code/ui';
import { STATUS_LABEL, STATUS_TAG, pageColumns } from '../constants';
import type { PageRowActions } from '../types';
import PageToolbar from './PageToolbar';

/** 页面列表表格：虚拟表格 + 状态 / 操作列 + 底部分页 */
export default defineComponent({
  name: 'PageTable',
  props: {
    rows: { type: Array as PropType<PageMeta[]>, required: true },
    loading: { type: Boolean, default: false },
    pagination: {
      type: Object as PropType<{ page: number; total: number; pageSize: number }>,
      required: true,
    },
    actions: { type: Object as PropType<PageRowActions>, required: true },
    onCreate: { type: Function as PropType<() => void>, required: true },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, required: true },
  },
  setup(props) {
    return () => (
      <VxeGridWrap columns={pageColumns} data={props.rows} loading={props.loading} autoHeight>
        {{
          default: ({ dynamicColumns, dynamicData, dynamicOptions }: any) => (
            <TableGrid columns={dynamicColumns} tableData={dynamicData} gridOptions={dynamicOptions}>
              {{
                status: ({ row }: any) => (
                  <ElTag type={STATUS_TAG[row.status] as any} size="small">
                    {STATUS_LABEL[row.status]}
                  </ElTag>
                ),
                action: ({ row }: any) => (
                  <ElSpace>
                    <ElButton size="small" link onClick={() => props.actions.openDetail(row)}>
                      查看
                    </ElButton>
                    <ElButton size="small" link type="primary" onClick={() => props.actions.edit(row)}>
                      编辑
                    </ElButton>
                    <ElButton size="small" link onClick={() => props.actions.preview(row)}>
                      预览
                    </ElButton>
                    <ElButton size="small" link onClick={() => props.actions.copy(row)}>
                      复制
                    </ElButton>
                    {row.status === 'published' ? (
                      <ElButton size="small" link type="warning" onClick={() => props.actions.offline(row)}>
                        下线
                      </ElButton>
                    ) : (
                      <ElButton size="small" link type="success" onClick={() => props.actions.publish(row)}>
                        发布
                      </ElButton>
                    )}
                    {row.status === 'published' && (
                      <ElButton size="small" link onClick={() => props.actions.saveAsTemplate(row)}>
                        存模板
                      </ElButton>
                    )}
                    <ElButton size="small" link onClick={() => props.actions.openVersions(row)}>
                      版本
                    </ElButton>
                    <ElButton
                      size="small"
                      link
                      type="danger"
                      v-auth="'pages.delete'"
                      onClick={() => props.actions.remove(row)}
                    >
                      删除
                    </ElButton>
                  </ElSpace>
                ),
              }}
            </TableGrid>
          ),
          'grid-header': () => <PageToolbar onCreate={props.onCreate} />,
          'grid-footer': () => (
            <Pagination
              modelValue={props.pagination}
              onChange={(page: number, pageSize: number) => props.onPageChange(page, pageSize)}
            />
          ),
        }}
      </VxeGridWrap>
    );
  },
});
