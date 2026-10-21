import { defineComponent, PropType } from 'vue';
import type { Component } from 'vue';
import { css } from '@emotion/css';
import { RenderIcon } from '@free-code/icons';

const cardClass = css({
  display: 'flex',
  alignItems: 'center',
  gap: '10px',
  width: '100%',
  padding: '7px 10px',
  border: '1px solid var(--border-color-light)',
  borderRadius: '8px',
  background: 'var(--background-color-white)',
  fontFamily: 'inherit',
  textAlign: 'left',
  cursor: 'pointer',
  transition: 'border-color .15s, background-color .15s, box-shadow .15s, transform .15s',
  '&:hover': {
    borderColor: 'color-mix(in srgb, var(--primary-color) 45%, var(--border-color-light))',
    background: 'var(--background-color-subtle)',
    boxShadow: 'var(--shadow-sm)',
    transform: 'translateY(-1px)',
  },
  '&:active': {
    transform: 'translateY(0)',
  },
  '&:focus-visible': {
    outline: '2px solid var(--el-color-primary-light-5)',
    outlineOffset: '1px',
  },
  '&:disabled': {
    opacity: '.45',
    boxShadow: 'none',
    cursor: 'not-allowed',
    transform: 'none',
  },
});

const iconClass = css({
  display: 'flex',
  alignItems: 'center',
  justifyContent: 'center',
  flexShrink: 0,
  width: '28px',
  height: '28px',
  borderRadius: '8px',
  background: 'color-mix(in srgb, var(--primary-color) 10%, transparent)',
  color: 'var(--primary-color)',
});

const mainClass = css({
  display: 'flex',
  flexDirection: 'column',
  gap: '2px',
  minWidth: 0,
});

const nameClass = css({
  overflow: 'hidden',
  fontSize: '12px',
  fontWeight: 600,
  lineHeight: '16px',
  color: 'var(--foreground-color)',
  textOverflow: 'ellipsis',
  whiteSpace: 'nowrap',
});

const hintClass = css({
  fontSize: '11px',
  lineHeight: '14px',
  color: 'var(--foreground-color-secondary)',
});

/**
 * 可拖拽 / 可点击的资源卡片：图标 + 名称 + 说明。
 * 组合组件、业务组件等素材列表共用，拖拽能力由外层容器提供。
 */
export const AssetCard = defineComponent({
  name: 'AssetCard',
  props: {
    icon: { type: [String, Object] as PropType<string | Component>, default: 'lucide:box' },
    name: { type: String, default: '' },
    hint: { type: String, default: '' },
    disabled: { type: Boolean, default: false },
  },
  emits: ['click'],
  setup(props, { slots, emit }) {
    return () => (
      <button
        type="button"
        class={cardClass}
        disabled={props.disabled}
        title={props.disabled ? `${props.name}（不可用）` : props.name}
        aria-label={props.name}
        onClick={(event: MouseEvent) => emit('click', event)}
      >
        <span class={iconClass}>
          <RenderIcon icon={props.icon} size={15} />
        </span>
        <span class={mainClass}>
          <span class={nameClass}>{props.name}</span>
          {props.hint ? <span class={hintClass}>{props.hint}</span> : null}
        </span>
        {slots.default?.()}
      </button>
    );
  },
});
