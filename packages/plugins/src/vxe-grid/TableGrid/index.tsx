import { defineComponent, ref } from 'vue';
import type { VxeGridPropTypes, VxeTablePropTypes, VxeTableDefines } from 'vxe-table';
import { VxeGrid } from 'vxe-table';
import 'vxe-table/lib/style.css';
import 'vxe-pc-ui/lib/style.css';
import { containerCss } from '../styles';
import LoadingIndicator from './components/LoadingIndicator';
import EmptyIndicator from './components/EmptyIndicator';
import { useColumnSlots } from './composables/useColumnSlots';

export default defineComponent({
  name: 'TableGrid',
  props: {
    columns: { type: Array as () => VxeGridPropTypes.Column[], required: true },
    tableData: { type: Array as () => VxeTablePropTypes.Data, default: () => [] },
    gridOptions: { type: Object as () => Omit<Record<string, any>, 'Columns' | 'Data'>, default: () => ({}) },
    gridEvents: { type: Object as () => Record<string, any>, default: () => ({}) },
  },
  setup(props, { slots, expose }) {
    const vxeTableRef = ref<InstanceType<typeof VxeGrid>>();
    const { columnSlots } = useColumnSlots(() => props.columns, slots);

    expose({
      getTableRef: () => vxeTableRef.value,
      getFullData: () => vxeTableRef.value?.getFullData(),
      getCheckboxRecords: () => vxeTableRef.value?.getCheckboxRecords(),
      reloadData: (data: VxeTablePropTypes.Data) => vxeTableRef.value?.reloadData(data),
      setMergeCells: (mergeCells: VxeTableDefines.MergeOptions[]) => vxeTableRef.value?.setMergeCells(mergeCells),
      reloadRequest: () => vxeTableRef.value?.commitProxy('reload'),
      queryRequest: () => vxeTableRef.value?.commitProxy('query'),
    });

    return () => (
      <div class={containerCss}>
        <VxeGrid
          ref={vxeTableRef}
          columns={props.columns}
          data={props.tableData}
          v-slots={{
            ...columnSlots.value,
            // 自定义加载内容：vxe 默认内容依赖图标字体/i18n，缺注册时只剩黑罩
            loading: () => <LoadingIndicator />,
            // 空数据占位：默认文本太单薄，调用方传了 empty 插槽则优先用调用方的
            empty: slots.empty ?? (() => <EmptyIndicator />),
          }}
          {...props.gridOptions}
          {...props.gridEvents}
          {...({ class: 'table-grid' } as any)}
        />
      </div>
    );
  },
});
