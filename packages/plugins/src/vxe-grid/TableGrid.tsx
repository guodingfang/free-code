import { defineComponent, computed, ref } from 'vue';
import type { VxeGridPropTypes, VxeTablePropTypes, VxeTableDefines } from 'vxe-table';
import { VxeGrid } from 'vxe-table';
import 'vxe-table/lib/style.css';
import 'vxe-pc-ui/lib/style.css';
import { css, keyframes } from '@emotion/css';

/** 加载环旋转 / 遮罩淡入：vxe 默认的字体图标弹跳在表格上观感太重 */
const loadingSpin = keyframes({
  from: { transform: 'rotate(0deg)' },
  to: { transform: 'rotate(360deg)' },
});

const loadingFadeIn = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

/**
 * 加载态内容：自带的旋转环 + 文案。
 * 不用 vxe 的默认加载内容 —— 它依赖图标字体和 i18n 注册，admin 没注册时
 * 只剩一个遮罩（图标字形为空、文案为空），看起来就是「黑幕，没有提示」。
 */
const loadingContentCss = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  gap: '8px',
});

const loadingRingCss = css({
  width: '22px',
  height: '22px',
  border: '2px solid color-mix(in srgb, var(--primary-color) 18%, transparent)',
  borderTopColor: 'var(--primary-color)',
  borderRadius: '50%',
  animation: `${loadingSpin} 0.75s linear infinite`,
});

const loadingTextCss = css({
  fontSize: '12px',
  lineHeight: '16px',
  letterSpacing: '0.04em',
  color: 'var(--foreground-color-secondary)',
});

const containerCss = css({
  width: '100%',
  height: '100%',
  '.table-grid': {
    height: '100%',
    '.vxe-header--row': {
      '.vxe-cell': {
        minHeight: '36px !important',
      },
    },
    '.vxe-cell--checkbox .vxe-checkbox--icon.vxe-table-icon-checkbox-unchecked': {
      position: 'relative',
      '&::before': {
        opacity: 0,
      },
      '&::after': {
        content: '""',
        position: 'absolute',
        left: 0,
        top: 0,
        width: '16px',
        height: '16px',
        border: '1px solid var(--el-border-color-light)',
        borderRadius: '4px',
      },
      '&:hover::after': {
        borderColor: 'var(--el-color-primary)',
      },
    },
    '::-webkit-scrollbar': {
      width: '8px',
      height: '8px',
    },
    '::-webkit-scrollbar-thumb': {
      borderRadius: '2px',
    },

    /**
     * 加载遮罩：取当前作用域的主题表面（72%）+ 毛玻璃，代替 vxe 默认的黑罩。
     * 内容由下方 `loading` 插槽提供，这里只管遮罩本身。
     */
    '.vxe-loading': {
      backgroundColor: 'color-mix(in srgb, var(--background-color) 72%, transparent)',
      backdropFilter: 'blur(2px)',
      '&.is--visible': {
        animation: `${loadingFadeIn} 0.18s ease-out`,
      },
    },

    /**
     * 没有注册 `VxeLoading` 组件时（本项目只引了 vxe 的样式），vxe 会把 loading 插槽
     * 渲染进这个退化容器：`display:block` 的全尺寸绝对定位壳，既没有居中也没有背景，
     * 内容会贴在左上角。背景此时由 `.vxe-grid.is--loading::before` 提供，
     * 这里只补居中与淡入，不再叠一层底色。
     */
    '.vxe-loading--custom-wrapper': {
      backdropFilter: 'blur(2px)',
      '&.is--visible': {
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        animation: `${loadingFadeIn} 0.18s ease-out`,
      },
    },
  },
});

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

    // 扁平化所有列，包括子列
    const flatColumns = computed(() => {
      const result: VxeGridPropTypes.Column[] = [];
      const flatten = (columns: VxeGridPropTypes.Column[]) => {
        columns.forEach((column) => {
          if (column.children && column.children.length > 0) {
            flatten(column.children);
          } else {
            result.push(column);
          }
        });
      };
      flatten(props.columns);
      return result;
    });

    // 构建动态列插槽，转发父组件传入的列渲染器
    const columnSlots = computed(() => {
      return flatColumns.value.reduce(
        (accumulator, column) => {
          const field = column.field;
          if (field && slots[field]) {
            accumulator[field] = (slotProps: any) => slots[field]!(slotProps);
          }
          return accumulator;
        },
        {} as Record<string, (...args: any[]) => any>,
      );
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
      <div class={containerCss}>
        <VxeGrid
          ref={vxeTableRef}
          columns={props.columns}
          data={props.tableData}
          v-slots={{
            ...columnSlots.value,
            // 自定义加载内容：vxe 默认内容依赖图标字体/i18n，缺注册时只剩黑罩
            loading: () => (
              <div class={loadingContentCss}>
                <span class={loadingRingCss}></span>
                <span class={loadingTextCss}>加载中…</span>
              </div>
            ),
          }}
          {...props.gridOptions}
          {...props.gridEvents}
          {...({ class: 'table-grid' } as any)}
        />
      </div>
    );
  },
});
