import { defineComponent, type PropType } from 'vue';

/**
 * 绑定数据源时的加载 / 错误覆盖层：图表在等待首屏请求或请求失败时给出可见反馈，
 * 否则空图与「没配数据」看起来一样。未绑定（state 为 null）时不渲染任何东西。
 */
export default defineComponent({
  name: 'ChartApiOverlay',
  props: {
    state: { type: Object as PropType<{ loading: boolean; error: any } | null>, default: null },
    empty: { type: Boolean, default: false },
    emptyText: { type: String, default: '暂无数据' },
  },
  setup(props) {
    return () => {
      const state = props.state;
      if (state?.loading) {
        return (
          <div style={overlayStyle}>
            <span>图表数据加载中…</span>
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
