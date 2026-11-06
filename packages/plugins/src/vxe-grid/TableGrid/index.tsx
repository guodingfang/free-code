import { defineComponent, computed, onUnmounted, ref, watch } from 'vue';
import type { VxeGridPropTypes, VxeTablePropTypes, VxeTableDefines } from 'vxe-table';
import { VxeGrid } from 'vxe-table';
import 'vxe-table/lib/style.css';
import 'vxe-pc-ui/lib/style.css';
import { containerCss } from '../styles';
import LoadingIndicator from './components/LoadingIndicator';
import EmptyIndicator from './components/EmptyIndicator';
import ErrorIndicator from './components/ErrorIndicator';
import TableSkeleton from './components/TableSkeleton';
import { useColumnSlots } from './composables/useColumnSlots';

export default defineComponent({
  name: 'TableGrid',
  props: {
    columns: { type: Array as () => VxeGridPropTypes.Column[], required: true },
    tableData: { type: Array as () => VxeTablePropTypes.Data, default: () => [] },
    gridOptions: { type: Object as () => Omit<Record<string, any>, 'Columns' | 'Data'>, default: () => ({}) },
    gridEvents: { type: Object as () => Record<string, any>, default: () => ({}) },
    emptyText: { type: String, default: '暂无数据' },
    rowAnimation: { type: Boolean, default: false },
    loadingSkeleton: { type: Boolean, default: false },
    error: { type: [Object, String], default: null },
  },
  setup(props, { slots, expose }) {
    const vxeTableRef = ref<InstanceType<typeof VxeGrid>>();
    const { columnSlots } = useColumnSlots(() => props.columns, slots);

    /**
     * 骨架屏自带表头、铺满整个表格区域，因此显示期间关掉 vxe 的 loading 遮罩：
     * 否则遮罩会把真表头压暗，骨架又由遮罩居中，纵向位置对不上。
     */
    const showSkeleton = computed(
      () => props.loadingSkeleton && Boolean((props.gridOptions as any)?.loading) && props.tableData.length === 0,
    );
    const gridLoading = computed(() => (showSkeleton.value ? false : Boolean((props.gridOptions as any)?.loading)));

    // 入场只在首次拿到非空数据时播一次；改配置或后续刷新都不重播
    const entering = ref(false);
    let entered = false;
    let enterTimer: number | undefined;
    watch(
      () => props.tableData.length,
      (length) => {
        if (!props.rowAnimation || entered || !length) return;
        entered = true;
        entering.value = true;
        enterTimer = window.setTimeout(() => {
          entering.value = false;
        }, 600);
      },
      { immediate: true },
    );
    onUnmounted(() => {
      if (enterTimer !== undefined) window.clearTimeout(enterTimer);
    });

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
      <div
        class={[containerCss, entering.value && 'table-rows--enter', showSkeleton.value && 'table-skeleton--active']}
      >
        <VxeGrid
          ref={vxeTableRef}
          columns={props.columns}
          data={props.tableData}
          v-slots={{
            ...columnSlots.value,
            // 自定义加载内容：vxe 默认内容依赖图标字体/i18n，缺注册时只剩黑罩
            loading: () => <LoadingIndicator />,
            // 空数据占位：默认文本太单薄，调用方传了 empty 插槽则优先用调用方的
            empty: slots.empty ?? (() => <EmptyIndicator text={props.emptyText} />),
          }}
          {...props.gridOptions}
          {...props.gridEvents}
          loading={gridLoading.value}
          {...({ class: 'table-grid' } as any)}
        />
        {showSkeleton.value && <TableSkeleton columns={props.columns} />}
        <ErrorIndicator error={props.error} />
      </div>
    );
  },
});
