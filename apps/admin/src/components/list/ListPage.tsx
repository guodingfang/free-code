import { defineComponent } from 'vue';
import type { Component, PropType } from 'vue';
import type { ITableColumn } from '@free-code/plugins/vxe-grid';
import { Page } from '@free-code/ui';
import ListFilters from './ListFilters';
import type { ListFilterField } from './ListFilters';
import ListPanel from './ListPanel';
import ListTable from './ListTable';
import type { ListPagination } from './ListTable';
import { countChipClass, countChipValueClass } from './styles';

/**
 * 标准列表页：页头（图标 / 标题 / 统计 / 主操作）+ 筛选条 + 表格 + 分页。
 * 结构特殊的页面（页签内、树形拖拽）仍直接用 ListPanel + ListTable 组合。
 */
export default defineComponent({
  name: 'AdminListPage',
  props: {
    title: { type: String, default: '' },
    description: { type: String, default: '' },
    icon: { type: [Object, Function] as PropType<Component>, default: undefined },
    count: { type: Number, default: undefined },
    /** 统计胶囊里的单位，如「个模块」「条日志」 */
    countLabel: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    /** 筛选条绑定的响应式查询对象（useListQuery 的 query） */
    query: { type: Object as PropType<object>, default: undefined },
    filters: { type: Array as PropType<ListFilterField[]>, default: () => [] },
    search: { type: Function as PropType<() => void>, default: undefined },
    reset: { type: Function as PropType<() => void>, default: undefined },
    columns: { type: Array as PropType<ITableColumn[]>, required: true },
    data: { type: Array as PropType<Record<string, any>[]>, default: () => [] },
    pagination: { type: Object as PropType<ListPagination>, default: undefined },
    pageSizes: { type: Array as PropType<number[]>, default: () => [10, 20, 50] },
    options: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
    gridEvents: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
    rowClassName: { type: [String, Function] as PropType<any>, default: undefined },
    /** 整行点击（打开详情）：自动补 cursor-pointer 并合并到 gridEvents.onCellClick */
    onRowClick: { type: Function as PropType<(row: any) => void>, default: undefined },
    cellSlots: { type: Object as PropType<Record<string, (params: any) => any>>, default: () => ({}) },
    onPageChange: { type: Function as PropType<(page: number, pageSize: number) => void>, default: undefined },
  },
  setup(props, { slots }) {
    const renderBadge = () =>
      props.count == null ? null : (
        <span class={countChipClass}>
          共 <span class={countChipValueClass}>{props.count}</span> {props.countLabel}
        </span>
      );

    return () => (
      <Page>
        <ListPanel title={props.title} description={props.description} icon={props.icon}>
          {{
            badge: slots.badge ?? renderBadge,
            actions: slots.actions,
            toolbar:
              props.filters.length && props.query
                ? () => (
                    <ListFilters
                      model={props.query!}
                      fields={props.filters}
                      loading={props.loading}
                      onSearch={props.search}
                      onReset={props.reset}
                    />
                  )
                : slots.toolbar,
            default: () => (
              <ListTable
                columns={props.columns}
                data={props.data}
                loading={props.loading}
                pagination={props.pagination}
                pageSizes={props.pageSizes}
                options={props.options}
                gridEvents={props.gridEvents}
                rowClassName={props.rowClassName}
                onRowClick={props.onRowClick}
                cellSlots={props.cellSlots}
                onPageChange={props.onPageChange}
              />
            ),
          }}
        </ListPanel>
        {slots.default?.()}
      </Page>
    );
  },
});
