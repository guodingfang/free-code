import { computed, defineComponent, PropType, ref } from 'vue';
import { ElCheckbox, ElInput } from 'element-plus';
import { css } from '@emotion/css';

// 这里不能用 Tailwind：packages/components 在渲染链上，项目约定只用 Emotion / 原生 style
const headerCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '8px',
  padding: '4px 8px',
  minWidth: 0,
});
const searchCss = css({
  flex: 1,
  minWidth: 0,
});
const countCss = css({
  marginLeft: 'auto',
  fontSize: '11px',
  color: 'var(--foreground-color-disabled)',
});

/**
 * 多选下拉的「全选 + 搜索」表头（Element Plus 的 `header` 插槽内容）。
 *
 * 目标项目的 `SelectHeader` 就是这个形态：下拉顶部一行「全选」勾选框，
 * 旁边一个搜索框只过滤下拉里的选项（不动当前已选）。
 */
export default defineComponent({
  name: 'SelectHeader',
  props: {
    /** 当前选中值 */
    modelValue: { type: Array as PropType<any[]>, default: () => [] },
    /** 全部可选值（未过滤） */
    values: { type: Array as PropType<any[]>, default: () => [] },
    /** 是否显示搜索框 */
    searchable: { type: Boolean, default: true },
    /** 过滤后回调：让父级只渲染命中的选项 */
    onFilter: { type: Function as PropType<(keyword: string) => void>, default: undefined },
    /** 全选 / 取消全选 */
    onToggleAll: { type: Function as PropType<(checked: boolean) => void>, default: undefined },
    /** 全选文案 */
    label: { type: String, default: '全选' },
    placeholder: { type: String, default: '搜索选项' },
  },
  setup(props) {
    const keyword = ref('');
    const selectedCount = computed(() => props.modelValue.length);
    const allChecked = computed(() => props.values.length > 0 && selectedCount.value >= props.values.length);
    const indeterminate = computed(() => selectedCount.value > 0 && !allChecked.value);

    const handleKeyword = (value: string) => {
      keyword.value = value;
      props.onFilter?.(value);
    };

    return () => (
      // 一行放完：勾选框 + 搜索框；多一行就多占一块下拉的可视区域
      <div
        class={headerCss}
        // 下拉面板里的点击默认会关面板，这一层要拦住
        onClick={(event: MouseEvent) => event.stopPropagation()}
      >
        <ElCheckbox
          modelValue={allChecked.value}
          indeterminate={indeterminate.value}
          size="small"
          onChange={(checked: any) => props.onToggleAll?.(Boolean(checked))}
        >
          {props.label}
        </ElCheckbox>
        {props.searchable ? (
          <ElInput
            class={searchCss}
            modelValue={keyword.value}
            size="small"
            clearable
            placeholder={props.placeholder}
            onUpdate:modelValue={handleKeyword}
          />
        ) : (
          <span class={countCss}>
            {selectedCount.value}/{props.values.length}
          </span>
        )}
      </div>
    );
  },
});
