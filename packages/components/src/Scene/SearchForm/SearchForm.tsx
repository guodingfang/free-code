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

const actionsCss = css({
  display: 'flex',
  alignItems: 'center',
  gap: '12px',
  marginTop: '12px',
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
    const formRef = ref<HTMLElement | null>(null);
    const rowHeight = ref(0);
    const overflowing = ref(false);

    const measure = () => {
      const el = formRef.value;
      if (!el || !foldable.value) {
        overflowing.value = false;
        return;
      }
      const firstItem = el.querySelector('.el-form-item') as HTMLElement | null;
      const height = firstItem?.offsetHeight ?? 32;
      rowHeight.value = height;
      // 收起态下 clientHeight 被限制、scrollHeight 仍是全高，两种状态都能判断
      overflowing.value = el.scrollHeight > height + 8;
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
      const collapsedStyle =
        foldable.value && folded.value && rowHeight.value
          ? { maxHeight: `${rowHeight.value}px`, overflow: 'hidden' }
          : undefined;

      return (
        <div ref={componentRef} style={config?.style} data-id={id} data-type={type}>
          <ElForm
            ref={(el: any) => (formRef.value = el?.$el ?? el)}
            inline
            labelWidth={labelWidth}
            {...formProps}
            style={collapsedStyle}
            class={css({
              display: 'flex',
              gap: '12px',
              flexWrap: 'wrap',
              '.el-form-item': {
                margin: '0 !important',
                display: 'flex',
                alignItems: 'center',
              },
            })}
          >
            {fields}
          </ElForm>
          {/* 操作区放在裁剪区之外：收起时字段被裁掉，查询/重置不能跟着消失 */}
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
        </div>
      );
    };
  },
});
