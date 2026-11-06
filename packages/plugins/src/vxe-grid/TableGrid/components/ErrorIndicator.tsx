import { defineComponent } from 'vue';

const overlayStyle: Record<string, string> = {
  position: 'absolute',
  inset: '0',
  zIndex: '2',
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  padding: '16px',
  textAlign: 'center',
  fontSize: '13px',
  color: 'var(--danger-color)',
  background: 'color-mix(in srgb, var(--background-color) 82%, transparent)',
};

/** 接口失败覆盖层：只在 error 存在时渲染，加载态仍交给 vxe 遮罩 / 骨架屏 */
export default defineComponent({
  name: 'GridErrorIndicator',
  props: {
    error: { type: [Object, String], default: null },
  },
  setup(props) {
    return () => {
      if (!props.error) return null;
      const message =
        typeof props.error === 'string' ? props.error : (props.error as { message?: string })?.message || '请稍后重试';
      return (
        <div style={overlayStyle} role="alert">
          <span>数据加载失败：{message}</span>
        </div>
      );
    };
  },
});
