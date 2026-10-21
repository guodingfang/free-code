import { defineComponent, PropType } from 'vue';
import type { Component } from 'vue';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';

const rootClass = css({
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  gap: '8px',
  padding: '32px 16px',
  textAlign: 'center',
});

const iconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  width: '36px',
  height: '36px',
  borderRadius: '10px',
  background: 'var(--background-color-subtle)',
  color: 'var(--foreground-color-secondary)',
});

const titleClass = css({
  fontSize: '12px',
  fontWeight: 600,
  lineHeight: '16px',
  color: 'var(--foreground-color)',
});

const hintClass = css({
  maxWidth: '220px',
  fontSize: '12px',
  lineHeight: 1.6,
  color: 'var(--foreground-color-secondary)',
});

/** 面板空状态：图标 + 标题 + 一句可执行的提示（编辑器、后台面板通用） */
export const PanelEmpty = defineComponent({
  name: 'PanelEmpty',
  props: {
    icon: { type: [String, Object] as PropType<string | Component>, default: '' },
    title: { type: String, default: '' },
    hint: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <div class={rootClass}>
        {props.icon ? (
          <div class={iconClass}>
            <RenderIcon icon={props.icon} size={18} />
          </div>
        ) : null}
        <div class={titleClass}>{props.title}</div>
        {props.hint ? <div class={hintClass}>{props.hint}</div> : null}
      </div>
    );
  },
});
