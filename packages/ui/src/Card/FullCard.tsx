import { computed, defineComponent } from 'vue';
import { ElScrollbar } from 'element-plus';
import { css } from '@emotion/css';

const fullCardClass = css({
  height: '100%',
  width: '100%',
  backgroundColor: 'var(--background-color-white)',
  display: 'flex',
  flexDirection: 'column',
  overflow: 'hidden',
  border: '1px solid var(--border-color)',
  '.el-scrollbar__bar': {
    zIndex: 10000,
  },
  '.card-header': {
    paddingTop: '20px',
  },
  '.card-table-content': {
    flex: 1,
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
  },
  '.full-card-scroll': {
    flex: 1,
    minHeight: 0,
  },
});

/**
 * 全屏卡片：占满视口高度的滚动容器（内部 ElScrollbar）。
 * header 具名插槽 + 默认插槽（表格内容区），高度按页面常量 calc 计算。
 */
export const FullCard = defineComponent({
  name: 'FullCard',
  props: {
    padding: { type: String, default: '0' },
    borderRadius: { type: String, default: '10px' },
    borderWidth: { type: String, default: '1px' },
    showHeaderSplitLine: { type: Boolean, default: false },
    allowCollapse: { type: Boolean, default: false },
  },
  setup(props, { slots }) {
    const contentStyle = computed(() => ({
      height: `calc(100vh - 90px - 20px - var(--app-container-padding) - var(--app-container-padding))`,
      borderRadius: props.borderRadius,
      borderWidth: props.borderWidth,
    }));

    return () => (
      <div class={fullCardClass} style={contentStyle.value}>
        {/* header 固定在滚动区外，长表格滚动时标题与操作仍然可见 */}
        {slots.header ? <div class="card-header">{slots.header!()}</div> : null}
        <ElScrollbar class="full-card-scroll" max-height="100%">
          <div class="card-table-content">{slots.default?.()}</div>
        </ElScrollbar>
      </div>
    );
  },
});
