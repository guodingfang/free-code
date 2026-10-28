import { defineComponent } from 'vue';
import type { PropType } from 'vue';
import { ElButton, ElDropdown, ElDropdownItem, ElDropdownMenu, ElSpace, ElTag } from 'element-plus';
import type { PageMeta } from '@free-code/types';
import { TableGrid, VxeGridWrap } from '@free-code/plugins/vxe-grid';
import { Pagination } from '@free-code/ui';
import ChevronDown from '~icons/lucide/chevron-down';
import { STATUS_LABEL, STATUS_TAG, pageColumns } from '../constants';
import type { PageRowActions } from '../types';
import PageToolbar from './PageToolbar';

/** 「更多」下拉里的次要操作：命令名 → 行操作 */
const MORE_ACTIONS = ['detail', 'copy', 'template', 'versions', 'remove'] as const;
type MoreAction = (typeof MORE_ACTIONS)[number];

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
    /** 高频操作（编辑 / 预览 / 发布状态）留在行内，其余收进「更多」，避免操作列铺成一面按钮墙 */
    const handleMoreCommand = (command: MoreAction, row: PageMeta) => {
      switch (command) {
        case 'detail':
          props.actions.openDetail(row);
          break;
        case 'copy':
          props.actions.copy(row);
          break;
        case 'template':
          props.actions.saveAsTemplate(row);
          break;
        case 'versions':
          props.actions.openVersions(row);
          break;
        case 'remove':
          props.actions.remove(row);
          break;
      }
    };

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
                  <ElSpace size={4}>
                    <ElButton size="small" link type="primary" onClick={() => props.actions.edit(row)}>
                      编辑
                    </ElButton>
                    <ElButton size="small" link onClick={() => props.actions.preview(row)}>
                      预览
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
                    <ElDropdown
                      trigger="click"
                      onCommand={(command: MoreAction) => handleMoreCommand(command, row)}
                    >
                      {{
                        default: () => (
                          <ElButton size="small" link>
                            更多
                            <ChevronDown class="action-more-icon" />
                          </ElButton>
                        ),
                        dropdown: () => (
                          <ElDropdownMenu>
                            <ElDropdownItem command="detail">查看详情</ElDropdownItem>
                            <ElDropdownItem command="copy">复制页面</ElDropdownItem>
                            <ElDropdownItem command="template" disabled={row.status !== 'published'}>
                              存为模板
                            </ElDropdownItem>
                            <ElDropdownItem command="versions">版本记录</ElDropdownItem>
                            <ElDropdownItem command="remove" divided class="is-danger" v-auth="'pages.delete'">
                              删除
                            </ElDropdownItem>
                          </ElDropdownMenu>
                        ),
                      }}
                    </ElDropdown>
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
