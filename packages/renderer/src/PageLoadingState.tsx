import { defineComponent, onBeforeUnmount, onMounted, ref, type PropType } from 'vue';
import { css, keyframes } from '@emotion/css';
import type { StyleSetMode } from '@free-code/types';
import { ThemeProvider } from '@free-code/ui/src/Themes/ThemeProvider';

const fadeIn = keyframes({
  from: { opacity: 0 },
  to: { opacity: 1 },
});

const spin = keyframes({
  from: { transform: 'rotate(0deg)' },
  to: { transform: 'rotate(360deg)' },
});

const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '12px',
  width: '100%',
  minHeight: '280px',
  padding: '24px 16px',
  boxSizing: 'border-box',
  color: 'var(--foreground-color-secondary, #909399)',
  animation: `${fadeIn} 0.2s ease`,
});

const ringClass = css({
  width: '32px',
  height: '32px',
  borderRadius: '50%',
  background:
    'conic-gradient(from 90deg, color-mix(in srgb, var(--primary-color, #3185dc) 0%, transparent), var(--primary-color, #3185dc))',
  mask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
  WebkitMask: 'radial-gradient(farthest-side, transparent calc(100% - 3px), #000 calc(100% - 3px))',
  animation: `${spin} 0.9s linear infinite`,
  '@media (prefers-reduced-motion: reduce)': { animation: 'none' },
});

const textClass = css({
  fontSize: '13px',
  lineHeight: 1.5,
  letterSpacing: '0.02em',
});

/**
 * 页面数据与组件 chunk 加载期间的占位，渲染端两个入口共用。
 * 宿主挂载容器的高度由内容决定（没有 100% 可继承），这里量最近的滚动容器把可用高度撑满，
 * 占位才会在内容区里真正居中。
 */
export default defineComponent({
  name: 'PageLoadingState',
  props: {
    text: { type: String, default: '页面加载中…' },
    mode: { type: String as PropType<StyleSetMode>, default: undefined },
    tokens: { type: Object as PropType<Record<string, string>>, default: undefined },
  },
  setup(props) {
    const rootRef = ref<HTMLElement | null>(null);
    const minHeight = ref(0);
    let scroller: HTMLElement | null = null;
    let observer: ResizeObserver | null = null;

    const measure = () => {
      const root = rootRef.value;
      if (!root) return;
      const rootTop = root.getBoundingClientRect().top;
      const containerTop = scroller ? scroller.getBoundingClientRect().top : 0;
      const containerHeight = scroller ? scroller.clientHeight : window.innerHeight;
      const available = Math.floor(containerHeight - Math.max(rootTop - containerTop, 0));
      minHeight.value = Math.max(available, 260);
    };

    onMounted(() => {
      const root = rootRef.value;
      if (root) {
        let node = root.parentElement;
        while (node && node !== document.body) {
          const style = window.getComputedStyle(node);
          if ((style.overflowY === 'auto' || style.overflowY === 'scroll') && node.clientHeight > 0) {
            scroller = node;
            break;
          }
          node = node.parentElement;
        }
      }
      measure();
      window.addEventListener('resize', measure);
      if (typeof ResizeObserver !== 'undefined') {
        observer = new ResizeObserver(measure);
        observer.observe(scroller ?? document.documentElement);
      }
    });

    onBeforeUnmount(() => {
      window.removeEventListener('resize', measure);
      observer?.disconnect();
      observer = null;
    });

    return () => (
      <ThemeProvider mode={props.mode} tokens={props.tokens}>
        <div
          ref={rootRef}
          class={rootClass}
          style={minHeight.value ? { minHeight: `${minHeight.value}px` } : undefined}
          role="status"
          aria-live="polite"
          aria-label={props.text}
        >
          <span class={ringClass} aria-hidden="true" />
          <span class={textClass}>{props.text}</span>
        </div>
      </ThemeProvider>
    );
  },
});
