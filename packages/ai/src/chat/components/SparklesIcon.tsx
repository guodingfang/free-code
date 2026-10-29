import { defineComponent } from 'vue';

/** 助手身份的四角星图标：内联 SVG，避免为一个小图标再引依赖 */
export default defineComponent({
  name: 'SparklesIcon',
  props: {
    size: { type: Number, default: 14 },
  },
  setup(props) {
    return () => (
      <svg viewBox="0 0 24 24" width={props.size} height={props.size} fill="currentColor" aria-hidden="true">
        <path d="M12 2.6l1.83 5.09 5.09 1.83-5.09 1.83L12 16.44l-1.83-5.09L5.08 9.52l5.09-1.83L12 2.6z" />
        <path d="M18.6 14.6l.83 2.29 2.29.83-2.29.83-.83 2.29-.83-2.29-2.29-.83 2.29-.83.83-2.29z" />
      </svg>
    );
  },
});
