import { defineComponent } from 'vue';
import { css } from '@emotion/css';

const panelTitleClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  '.left-line': {
    height: '18px',
    width: '3px',
    backgroundColor: 'var(--foreground-color-active)',
  },
  '.panel-title-text': {
    fontWeight: 600,
    color: 'var(--foreground-color-active)',
    whiteSpace: 'nowrap',
    overflow: 'hidden',
    textOverflow: 'ellipsis',
  },
});

/** 面板标题：左侧强调竖线 + 标题文字（超长省略） */
export const PanelTitle = defineComponent({
  name: 'PanelTitle',
  props: {
    title: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={panelTitleClass}>
        <div class="left-line"></div>
        <div class="panel-title-text">{props.title}</div>
      </div>
    );
  },
});
