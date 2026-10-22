import { defineComponent, type PropType } from 'vue';
import { ElPagination } from 'element-plus';
import { css } from '@emotion/css';

/** Pagination 数据模型：page / total / pageSize */
export interface PaginationModel {
  page: number;
  total: number;
  pageSize: number;
}

const paginationBlockClass = css({
  '.el-pagination': {
    fontSize: '12px',
    '.el-pager li': {
      height: '28px',
      width: '28px',
      minWidth: '28px',
      fontSize: '12px',
      fontWeight: 400,
      borderRadius: '6px',
      boxSizing: 'border-box',
      '&.is-active': {
        border: 'none',
      },
    },
    '.el-pagination__total': {
      fontSize: '12px',
      color: 'var(--foreground-color-secondary)',
    },
    '.el-pagination__sizes': {
      '.el-select': {
        width: '96px',
        '.el-select__wrapper': {
          backgroundColor: 'transparent !important',
          fontSize: '12px',
        },
      },
    },
    '.btn-prev, .btn-next': {
      height: '28px',
      width: '28px',
      minWidth: '28px',
      backgroundColor: 'transparent',
      borderRadius: '6px',
      border: '1px solid var(--border-color)',
      fontSize: '14px',
      boxSizing: 'border-box',
    },
    '.el-pagination__jump': {
      fontSize: '12px',
      color: 'var(--foreground-color-secondary)',
      '.el-pagination__editor.el-input': {
        width: '30px',
        '.el-input__wrapper': {
          width: '30px',
          padding: '0',
          backgroundColor: 'transparent',
          '.el-input__inner': {
            width: '30px',
            borderRadius: '4px',
          },
        },
      },
    },
  },
});

/**
 * 分页组件：以 modelValue（{ page, total, pageSize }）为唯一数据源。
 * - 翻页/改页大小都通过 emit('change', page, pageSize) 通知父组件
 * - isChangeSizeResetPage 控制「改页大小时自动回到第 1 页」（默认开启）
 */
export const Pagination = defineComponent({
  name: 'Pagination',
  props: {
    modelValue: {
      type: Object as PropType<PaginationModel>,
      default: () => ({ page: 1, total: 0, pageSize: 10 }),
    },
    layout: {
      type: String,
      default: 'prev, pager, next, jumper',
    },
    pageSizes: {
      type: Array as PropType<number[]>,
      default: () => [10, 20, 50],
    },
    isChangeSizeResetPage: {
      type: Boolean,
      default: true,
    },
  },
  emits: ['change'],
  setup(props, { emit }) {
    const handleSizeChange = (size: number) => {
      if (props.isChangeSizeResetPage) {
        props.modelValue.page = 1;
      }
      emit('change', props.modelValue.page, size);
    };

    const handleCurrentChange = (page: number) => {
      emit('change', page, props.modelValue.pageSize);
    };

    return () => (
      <div class={paginationBlockClass}>
        <ElPagination
          v-model:currentPage={props.modelValue.page}
          v-model:pageSize={props.modelValue.pageSize}
          size="default"
          background
          layout={props.layout}
          total={props.modelValue.total}
          pageSizes={props.pageSizes}
          onSize-change={handleSizeChange}
          onCurrent-change={handleCurrentChange}
        />
      </div>
    );
  },
});
