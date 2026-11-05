import { defineComponent, nextTick, type PropType } from 'vue';
import { ElForm, ElFormItem } from 'element-plus';
import { css } from '@emotion/css';
import { omit } from 'lodash-es';
import { Button } from '../General/Button';
import { FormItem } from './FormItem';
import type { FormSchemaItem } from './types';

const wrapClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '20px',
});

const headerClass = css({
  display: 'flex',
  justifyContent: 'space-between',
});

const titleClass = css({
  flex: 1,
  fontSize: '13px',
  fontWeight: 600,
  lineHeight: '20px',
  color: 'var(--foreground-color-emphasis)',
});

const headerAfterClass = css({
  color: 'var(--foreground-color-secondary)',
});

const buttonsClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  '.el-button + .el-button': {
    marginLeft: '0',
  },
});

const bodyClass = css({
  display: 'flex',
  columnGap: '58px',
  rowGap: '20px',
  flexWrap: 'wrap',
});

// 等宽四列：字段多时 flex 换行会留下「5 + 1」的孤行，grid 固定列数后每行都排满。
// 开启后每列等宽，item.width 不再生效。
const gridBodyClass = css({
  display: 'grid',
  gridTemplateColumns: 'repeat(4, minmax(0, 1fr))',
  columnGap: '32px',
  rowGap: '20px',
  '.el-form-item': {
    minWidth: 0,
  },
  '@media (max-width: 1100px)': {
    gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
  },
});

const itemClass = css({
  marginBottom: '0 !important',
  '.el-form-item__label': {
    display: 'flex',
    alignItems: 'center',
  },
});

const itemContentClass = css('box-sizing: border-box !important');

// 搜索表单：modelValue 由内部控件原地修改（父组件同一对象可见）；重置后自动再触发一次 search。
// onResetAfter 为异步重置钩子，父组件确认后调用传入的 callback 完成重置。
export const SearchForm = defineComponent({
  name: 'SearchForm',
  props: {
    schema: {
      type: Array as PropType<FormSchemaItem[]>,
      default: () => [],
    },
    modelValue: {
      type: Object as PropType<Record<string, any>>,
      default: () => ({}),
    },
    itemWidth: {
      type: String,
      default: '252px',
    },
    /** 等宽四列布局：字段多时比 flex 换行整齐；开启后忽略各项 width */
    grid: {
      type: Boolean,
      default: false,
    },
    loading: {
      type: Boolean,
      default: false,
    },
    labelWidth: {
      type: String,
      default: '',
    },
    title: {
      type: String,
      default: '查询条件',
    },
    hiddenSearch: {
      type: Boolean,
      default: false,
    },
    onResetAfter: {
      type: Function as PropType<(callback: () => void) => void>,
    },
  },
  emits: ['search', 'reset'],
  setup(props, { slots, emit }) {
    const handleSearch = () => {
      emit('search', props.modelValue);
    };

    const resetValues = () => {
      props.schema.forEach((item) => {
        props.modelValue[item.value] = item.default;
      });
      emit('reset');
      nextTick(() => {
        emit('search', props.modelValue);
      });
    };

    const handleReset = () => {
      if (props.onResetAfter) {
        props.onResetAfter(resetValues);
      } else {
        resetValues();
      }
    };

    return () => (
      <ElForm model={props.modelValue} class={wrapClass} label-width={props.labelWidth}>
        <div class={headerClass}>
          <span class={titleClass}>{props.title}</span>
          {slots['header-before'] ? <div class={headerAfterClass}>{slots['header-before']!()}</div> : null}
          {!props.hiddenSearch ? (
            <div class={buttonsClass}>
              <Button type="primary" loading={props.loading} onClick={handleSearch}>
                查询
              </Button>
              <Button type="primary" plain loading={props.loading} onClick={handleReset}>
                重置
              </Button>
            </div>
          ) : null}
          {slots['header-after'] ? <div class={headerAfterClass}>{slots['header-after']!()}</div> : null}
        </div>
        <div class={props.grid ? gridBodyClass : bodyClass}>
          {props.schema.map((item) =>
            item.hidden ? null : (
              <ElFormItem key={item.value} label={item.label} prop={item.value} class={itemClass}>
                {slots[item.value] ? (
                  slots[item.value]!({ option: item })
                ) : (
                  <FormItem
                    class={itemContentClass}
                    form={props.modelValue}
                    props={{ ...omit(item, ['width', 'hidden']) }}
                    style={{ width: props.grid ? '100%' : item.width || props.itemWidth }}
                  />
                )}
                {slots[`${item.value}-after`] ? slots[`${item.value}-after`]!() : null}
              </ElFormItem>
            ),
          )}
        </div>
      </ElForm>
    );
  },
});
