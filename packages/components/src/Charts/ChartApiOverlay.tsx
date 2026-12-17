import { defineComponent, type PropType } from 'vue';

/**
 * 数据源加载 / 错误覆盖层；未绑定（state 为 null）时不渲染。
 */
export default defineComponent({
  name: 'ChartApiOverlay',
  props: {
    state: { type: Object as PropType<{ loading: boolean; error: any } | null>, default: null },
    empty: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无数据' },
    loadingText: { type: String, default: '图表数据加载中…' },
  },
  setup(props) {
    return () => {
      const state = props.state;
      if (state?.loading) {
        return (
          <div style={overlayStyle}>
            <span>{props.loadingText}</span>
          </div>
        );
      }
      if (state?.error) {
        return (
          <div style={overlayStyle}>
            <span style={{ color: 'var(--danger-color)' }}>
              数据加载失败：{state.error?.message || String(state.error)}
            </span>
          </div>
        );
      }
      if (props.empty) {
        return (
          <div style={overlayStyle}>
            <span>{props.emptyText}</span>
          </div>
        );
      }
      return null;
    };
  },
});

const overlayStyle: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  fontSize: '13px',
  color: 'var(--foreground-color-secondary)',
  background: 'color-mix(in srgb, var(--background-color) 60%, transparent)',
};
