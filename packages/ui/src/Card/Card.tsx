import { defineComponent, ref } from 'vue';
import { ElIcon } from 'element-plus';
import { DArrowRight } from '@element-plus/icons-vue';
import { css } from '@emotion/css';

const cardContainerClass = css({
  background: 'var(--background-color)',
  border: '1px solid var(--border-color)',
  /* 投影由主题层给：admin 深色用深投影拉开层级，未定义 token 时保持无阴影 */
  boxShadow: 'var(--card-shadow, none)',
  display: 'flex',
  flexDirection: 'column',
  '&.glass-card': {
    background: 'var(--background-color-glass)',
    border: '1px solid var(--primary-color)',
    padding: '20px',
    backdropFilter: 'blur(10px)',
  },
  '.card-header': {
    height: '56px',
    padding: '0 20px',
    overflow: 'hidden',
    display: 'flex',
    flexDirection: 'column',
    '.header-content': {
      flex: 1,
      display: 'flex',
      alignItems: 'center',
      '.header-slot': {
        flex: 1,
        maxWidth: '100%',
      },
      '.collapse-btn': {
        display: 'flex',
        alignItems: 'center',
        cursor: 'pointer',
        gap: '4px',
        fontSize: '12px',
        color: 'var(--foreground-color)',
        '.icon-collapse': {
          transform: 'rotate(270deg)',
          '&.collapse': {
            transform: 'rotate(90deg)',
          },
        },
      },
    },
    '.split-line': {
      display: 'flex',
      alignItems: 'center',
      '.after': {
        width: '46px',
        height: '1px',
        background: 'var(--foreground-color-active)',
      },
      '.content': {
        flex: 1,
        height: '1px',
        backgroundColor: 'var(--border-color)',
      },
      '.before': {
        width: '14px',
        height: '2px',
        marginLeft: '4px',
        '&.before-1': { backgroundColor: '#d39156' },
        '&.before-2': { backgroundColor: '#608fce' },
        '&.before-3': { backgroundColor: '#81c4c5' },
      },
    },
  },
  '.card-content': {
    flex: 1,
    transition: 'max-height 0.3s ease-in-out',
    overflow: 'hidden',
    '&.collapse': {
      maxHeight: '0 !important',
      overflow: 'hidden',
    },
  },
});

/**
 * 通用卡片容器：可选玻璃卡片、header 具名插槽、分割线、折叠能力。
 * - header 插槽渲染头部内容；allowCollapse 时头部右侧出现「收起/展开」
 * - showHeaderSplitLine 在头部下方渲染三段式彩色分割线
 * - maxContentHeight 控制内容区最大高度（配合 allowCollapse 做折叠动画）
 */
export const Card = defineComponent({
  name: 'Card',
  props: {
    glassCard: { type: Boolean, default: false },
    padding: { type: String, default: '0' },
    borderRadius: { type: String, default: '10px' },
    borderWidth: { type: String, default: '1px' },
    showHeaderSplitLine: { type: Boolean, default: false },
    allowCollapse: { type: Boolean, default: false },
    maxContentHeight: { type: String, default: '1000px' },
  },
  setup(props, { slots }) {
    const collapse = ref(false);
    const hideSplitLine = ref(false);

    const handleCollapse = () => {
      collapse.value = !collapse.value;
      if (collapse.value) {
        setTimeout(() => {
          hideSplitLine.value = true;
        }, 250);
      } else {
        hideSplitLine.value = false;
      }
    };

    return () => (
      <div
        class={[cardContainerClass, props.glassCard ? 'glass-card' : '']}
        style={{
          padding: props.padding,
          borderRadius: props.borderRadius,
          borderWidth: props.borderWidth,
        }}
      >
        {slots.header ? (
          <div class="card-header">
            <div class="header-content">
              <div class="header-slot">{slots.header!()}</div>
              {props.allowCollapse ? (
                <div class="collapse-btn" onClick={handleCollapse}>
                  <span>{collapse.value ? '展开' : '收起'}</span>
                  <ElIcon class={['icon-collapse', collapse.value ? 'collapse' : '']}>
                    <DArrowRight />
                  </ElIcon>
                </div>
              ) : null}
            </div>
            {props.showHeaderSplitLine && !hideSplitLine.value ? (
              <div class="split-line">
                <div class="after"></div>
                <div class="content"></div>
                <div class="before before-1"></div>
                <div class="before before-2"></div>
                <div class="before before-3"></div>
              </div>
            ) : null}
          </div>
        ) : null}
        <div class={['card-content', collapse.value ? 'collapse' : '']} style={{ maxHeight: props.maxContentHeight }}>
          {slots.default?.()}
        </div>
      </div>
    );
  },
});
