import { computed, defineComponent, Fragment, onBeforeUnmount, onMounted, onUpdated, ref } from 'vue';
import type { VNode } from 'vue';
import type { ComponentType } from '@free-code/types';
import { BaseComponent } from '../../Abstract';
import { ElButton, ElForm, ElFormItem } from 'element-plus';
import { css } from '@emotion/css';

/** 把默认插槽里的 Fragment 摊平：折叠按「字段个数」算，必须看到真实的子节点 */
function flattenVNodes(nodes: VNode[]): VNode[] {
  const out: VNode[] = [];
  nodes.forEach((node) => {
    if (!node) return;
    const children = (node as any).children;
    if ((node as any).type === Fragment && Array.isArray(children)) {
      out.push(...flattenVNodes(children as VNode[]));
      return;
    }
    out.push(node);
  });
  return out;
}

// 字段与按钮同一行：原系统 fx-search-card 就是一个 flex-wrap 容器，
// 按钮作为最后一个 flex item 自然跟在末行字段之后，不单独占一行。
const FIELD_GAP = 16;
const ROW_GAP = 10;

const rowCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: `${FIELD_GAP}px`,
  rowGap: `${ROW_GAP}px`,
  '.el-form-item': {
    margin: '0 !important',
    display: 'flex',
    alignItems: 'center',
  },
});

/** 未折叠时整块「消失」：字段直接参与外层 flex，排布与无包裹时完全一致 */
const fieldsFlowingCss = css({
  display: 'contents',
});

/** 折叠时收成一个可裁剪的行容器，按钮排在它右侧而不是被一起裁掉 */
const fieldsClippedCss = css({
  display: 'flex',
  flexWrap: 'wrap',
  alignItems: 'center',
  columnGap: `${FIELD_GAP}px`,
  rowGap: `${ROW_GAP}px`,
  // basis 必须是 0：auto 会按内容宽度撑满整行，把按钮挤到下一行，
  // 折叠就失去了「一行装下」的意义
  flex: '1 1 0',
  minWidth: 0,
  // 必须裁掉：max-height 单独用不做裁剪，后面的字段会照常溢出显示
  overflow: 'hidden',
});

const actionsCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  flexShrink: 0,
});

export default defineComponent<
  ComponentType & { componentRef: any; onSearch?: (...args: any[]) => any; onReset?: (...args: any[]) => any }
>({
  props: { ...BaseComponent.props, onSearch: Function, onReset: Function },
  setup(props, { slots }) {
    const loading = ref(false);

    /**
     * 折叠：按**行**判定，不按字段个数。
     *
     * 收起时把表单限制成一行高度（`max-height` + `overflow: hidden`），
     * 超出的字段自然被裁掉；`scrollHeight` 在裁剪状态下仍是内容全高，
     * 所以「有没有超出」两种状态都能测出来 —— 测出来才显示「展开」按钮。
     *
     * 这样不管字段多宽、窗口多窄，都是一行装不下就折叠。
     */
    const foldable = computed(() => props.config?.props?.foldable === true);
    /** 用户点过之后以点击态为准；没点过就跟随面板配置 */
    const userFolded = ref<boolean | null>(null);
    const folded = computed(() =>
      userFolded.value === null ? props.config?.props?.defaultFolded === true : userFolded.value,
    );
    const fieldsRef = ref<HTMLElement | null>(null);
    const rowHeight = ref(0);
    const overflowing = ref(false);

    /**
     * 按**子元素位置**判溢出，而不是 `scrollHeight`：
     * 展开态字段容器是 `display: contents`（没有盒子，scrollHeight 恒为 0），
     * 折叠态才有 max-height。用「最底边 vs 首行底边」两种状态都能量。
     */
    const measure = () => {
      const wrapper = fieldsRef.value;
      const items = wrapper ? (Array.from(wrapper.children) as HTMLElement[]) : [];
      if (!foldable.value || !items.length) {
        overflowing.value = false;
        return;
      }
      const firstTop = items[0].getBoundingClientRect().top;
      const height = items[0].offsetHeight || 32;
      rowHeight.value = height;
      const maxBottom = Math.max(...items.map((item) => item.getBoundingClientRect().bottom));
      overflowing.value = maxBottom > firstTop + height + 8;
    };

    onMounted(() => {
      measure();
      window.addEventListener('resize', measure);
    });
    onBeforeUnmount(() => window.removeEventListener('resize', measure));
    // 字段增减 / 选项变化后重新判断是否还需要折叠按钮
    onUpdated(measure);

    const toggleFold = () => {
      userFolded.value = !folded.value;
    };

    const handleSearch = async () => {
      const result = props.onSearch?.();
      if (result && typeof result.then === 'function') {
        loading.value = true;
        try {
          await result;
        } finally {
          loading.value = false;
        }
      }
    };

    return () => {
      const { id, type, componentRef, config } = props;
      const { searchText = '查询', resetText = '重置', labelWidth, ...formProps } = config.props || {};
      // 全部字段都渲染，靠高度裁剪实现「一行」；不切片，避免 Fragment 展平带来的错位
      const fields = flattenVNodes(slots?.default?.() ?? []);
      const clipped = foldable.value && folded.value;
      const clipStyle = clipped && rowHeight.value ? { maxHeight: `${rowHeight.value}px` } : undefined;

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElForm inline labelWidth={labelWidth} {...formProps} class={rowCss}>
            {/* 折叠时只裁字段，按钮作为兄弟节点留在外面 */}
            <div ref={fieldsRef} class={clipped ? fieldsClippedCss : fieldsFlowingCss} style={clipStyle}>
              {fields}
            </div>
            <div class={actionsCss}>
              <ElButton type="primary" loading={loading.value} onClick={handleSearch}>
                {searchText}
              </ElButton>
              {resetText ? <ElButton onClick={() => props.onReset?.()}>{resetText}</ElButton> : null}
              {foldable.value && overflowing.value ? (
                <ElButton link type="primary" onClick={toggleFold}>
                  {folded.value ? '展开' : '收起'}
                </ElButton>
              ) : null}
            </div>
          </ElForm>
        </div>
      );
    };
  },
});
