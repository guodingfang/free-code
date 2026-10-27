import { defineComponent, type PropType } from 'vue';
import { ElEmpty, ElInput, ElPagination } from 'element-plus';
import { cx } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';
import {
  cellActiveClass,
  cellClass,
  countClass,
  emptyHintClass,
  emptyWrapClass,
  footerClass,
  gridClass,
  panelClass,
  searchClass,
} from '../styles';

/** 图标网格弹层内容：搜索框 + 6 列网格 + 空态 + 计数/分页 */
export default defineComponent({
  name: 'IconPickerPanel',
  props: {
    keyword: { type: String, default: '' },
    loading: { type: Boolean, default: false },
    /** 当前页图标 */
    icons: { type: Array as PropType<string[]>, required: true },
    /** 过滤后的总数（0 = 展示空态） */
    totalCount: { type: Number, default: 0 },
    selectedName: { type: String, default: '' },
    pageSize: { type: Number, default: 40 },
    currentPage: { type: Number, default: 1 },
    onSearch: { type: Function as PropType<(value: string) => void>, required: true },
    onPick: { type: Function as PropType<(icon: string) => void>, required: true },
    onPage: { type: Function as PropType<(page: number) => void>, required: true },
  },
  setup(props) {
    return () => (
      <div class={panelClass}>
        <ElInput
          class={searchClass}
          size="small"
          clearable
          modelValue={props.keyword}
          placeholder="搜索图标"
          onUpdate:modelValue={(value: string) => props.onSearch(value)}
        />
        {props.icons.length ? (
          <div class={gridClass}>
            {props.icons.map((icon) => (
              <button
                key={icon}
                type="button"
                title={icon}
                aria-label={icon}
                class={cx(cellClass, icon === props.selectedName ? cellActiveClass : '')}
                onClick={() => props.onPick(icon)}
              >
                <RenderIcon icon={icon} size={16} />
              </button>
            ))}
          </div>
        ) : (
          <div class={emptyWrapClass}>
            <ElEmpty description={props.loading ? '正在加载图标…' : '没有匹配的图标'} imageSize={48} />
            <span class={emptyHintClass}>也可以直接在输入框里填写图标名</span>
          </div>
        )}
        {props.totalCount ? (
          <div class={footerClass}>
            <span class={countClass}>
              共 {props.totalCount} 个{props.loading ? '（加载中…）' : ''}
            </span>
            {props.totalCount > props.pageSize ? (
              <ElPagination
                small
                background
                layout="prev, pager, next"
                total={props.totalCount}
                pageSize={props.pageSize}
                currentPage={props.currentPage}
                // Element Plus 的 emit 名是 update:current-page，JSX 属性只能按 kebab 写
                {...{ 'onUpdate:current-page': (page: number) => props.onPage(page) }}
              />
            ) : null}
          </div>
        ) : null}
      </div>
    );
  },
});
