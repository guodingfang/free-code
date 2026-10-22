import { defineComponent, computed, ref, nextTick, toRaw, toValue } from 'vue';
import type { VxeGridPropTypes, VxeTableProps } from 'vxe-table';
import { useResizeObserver } from '@vueuse/core';
import { css } from '@emotion/css';
import type { ITableColumn } from './types';

function debounce(callback: () => void, delay: number) {
  let timer: ReturnType<typeof setTimeout> | null = null;
  return () => {
    if (timer) clearTimeout(timer);
    timer = setTimeout(callback, delay);
  };
}

function omit<T extends Record<string, any>, K extends string>(source: T, keys: K[]): Omit<T, K> {
  const result = { ...source };
  keys.forEach((key) => delete result[key]);
  return result as Omit<T, K>;
}

const wrapCss = css({
  height: '100%',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

const headerCss = css({
  minHeight: '36px',
  paddingBottom: '12px',
  display: 'flex',
  alignItems: 'center',
});

const bodyCss = css({
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
});

const contentCss = css({
  flex: 1,
  overflow: 'auto',
});

const footerCss = css({
  minHeight: '56px',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'flex-end',
  paddingTop: '8px',
  boxSizing: 'content-box',
});

// dot 状态指示器样式
const dotCss = css({
  '.dot': {
    position: 'relative',
    display: 'inline-block',
    lineHeight: '32px',
    paddingLeft: '14px',
    '&::before': {
      position: 'absolute',
      content: '""',
      boxSizing: 'border-box',
      borderRadius: '50%',
      top: '12px',
      left: '0px',
      width: '8px',
      height: '8px',
    },
    '&.dot-blue': {
      color: 'var(--primary-color)',
      '&::before': { backgroundColor: 'var(--primary-color)' },
    },
    '&.dot-orange': {
      '&::before': { backgroundColor: 'var(--warning-color)' },
    },
    '&.dot-gray': {
      color: 'var(--foreground-color-secondary)',
      '&::before': { backgroundColor: 'var(--foreground-color-secondary)' },
    },
    '&.dot-red': {
      color: 'var(--danger-color)',
      '&::before': { backgroundColor: 'var(--danger-color)' },
    },
    '&.dot-green': {
      color: '#4da79f',
      '&::before': { backgroundColor: '#4da79f' },
    },
  },
});

export default defineComponent({
  name: 'VxeGridWrap',
  props: {
    columns: { type: Array as () => ITableColumn[], default: () => [] },
    data: { type: Array as () => Record<string, any>[], default: () => [] },
    options: { type: Object as () => Omit<VxeTableProps, 'Columns' | 'Data'>, default: () => ({}) },
    headerPadding: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    autoHeight: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const gridContentRef = ref<HTMLDivElement>();
    const gridFooterRef = ref<HTMLDivElement>();

    const footerHeight = ref(0);
    const gridContentHeight = ref(0);

    const handleResize = debounce(() => {
      gridContentHeight.value = gridContentRef.value?.clientHeight || 0;
    }, 300);

    useResizeObserver(gridContentRef, () => {
      handleResize();
    });

    // 处理列定义：过滤 hidden 列、枚举列格式化、对齐/溢出默认值
    const dynamicColumns = computed<VxeGridPropTypes.Column[]>(() => {
      const renderColumns = (columns: ITableColumn[]): VxeGridPropTypes.Column[] => {
        return columns
          .filter((item) => !toValue(item.hidden))
          .map((item) => {
            const column = { ...item } as any;
            column.align = column.align || 'center';
            column.showOverflow = true;

            if (item.enum) {
              return {
                ...omit(column, ['enum', 'dict']),
                type: 'html',
                children: item.children ? renderColumns(toRaw(item.children)) : undefined,
                formatter: ({ cellValue }: { cellValue: any }) => {
                  const current = item.dict?.find((entry) => entry.value === cellValue);
                  return `<span class="${current?.className || ''}">${current?.label || ''}</span>`;
                },
              };
            } else {
              return {
                ...column,
                children: item.children ? renderColumns(toRaw(item.children)) : undefined,
              };
            }
          });
      };
      return renderColumns(toRaw(props.columns));
    });

    const dynamicData = computed<Record<string, any>[]>(() => {
      return props.data || [];
    });

    const dynamicOptions = computed<VxeTableProps>(() => {
      const minHeight = props.data ? (props.data.length ? '0' : '200px') : '0';

      const options = { ...props.options };

      if (props.autoHeight) {
        options.maxHeight = gridContentHeight.value || 0;
      }

      return {
        border: true,
        scrollbarConfig: {
          width: 16,
          height: 16,
        },
        loading: props.loading,
        minHeight,
        ...options,
        rowConfig: {
          useKey: true,
          // 与 13px 正文字号配套的紧凑行高；调用方可通过 options.rowConfig 覆盖
          height: 40,
          ...options?.rowConfig,
        },
        columnConfig: {
          useKey: true,
          ...options?.columnConfig,
        },
      } as VxeTableProps;
    });

    const contentStyle = computed(() => {
      return {
        maxHeight: `calc(100% - ${footerHeight.value || 0}px)`,
        height: 'auto',
      };
    });

    async function calcContentHeight() {
      await nextTick();
      footerHeight.value = gridFooterRef.value?.offsetHeight || 0;
    }

    useResizeObserver(gridFooterRef, () => {
      if (gridFooterRef.value?.offsetHeight !== footerHeight.value) {
        calcContentHeight();
      }
    });

    return () => (
      <div class={[wrapCss, dotCss]}>
        {slots['grid-header'] && (
          <div class={headerCss} style={{ padding: props.headerPadding }}>
            {slots['grid-header']()}
          </div>
        )}

        <div class={bodyCss}>
          <div ref={gridContentRef} class={contentCss} style={contentStyle.value}>
            {slots.default?.({
              dynamicColumns: dynamicColumns.value,
              dynamicData: dynamicData.value,
              dynamicOptions: dynamicOptions.value,
            })}
          </div>

          {slots['grid-footer'] && (
            <div ref={gridFooterRef} class={footerCss}>
              {slots['grid-footer']()}
            </div>
          )}
        </div>
      </div>
    );
  },
});
