import { defineComponent, type PropType } from 'vue';
import { css } from '@emotion/css';
import type { DataCardItem } from './DataCard';

const dataImageCardClass = css({
  background: 'var(--background-color-white)',
  borderRadius: 'var(--border-radius-lg)',
  border: '1px solid var(--border-color)',
  display: 'inline-flex',
  alignItems: 'center',
  gap: '30px',
  padding: '8px 20px',
  '.icon': {
    width: '98px',
    height: '98px',
  },
  '.icon-slot': {
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  '.content': {
    flex: 1,
    display: 'flex',
    flexDirection: 'column',
    gap: '20px',
    '.empty': {
      fontSize: '12px',
      lineHeight: '18px',
      color: 'var(--foreground-color-disabled)',
    },
    '.item': {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      color: 'var(--foreground-color)',
      '.label': {
        fontSize: '14px',
        fontWeight: 400,
      },
      '.value': {
        fontSize: '20px',
        fontWeight: 600,
        color: 'var(--foreground-color-active)',
      },
    },
  },
});

/**
 * 带图标的横向数据卡片：左侧图标（icon 属性或 icon 具名插槽）+ 右侧 label/value 列表。
 * 原 demo 使用 @/assets 本地图片，包内无法解析，改为 icon 属性传入图片地址，
 * 需要更灵活的渲染时可用 icon 具名插槽覆盖。
 */
export const DataImageCard = defineComponent({
  name: 'DataImageCard',
  props: {
    dataList: {
      type: Array as PropType<DataCardItem[]>,
      default: () => [],
    },
    icon: { type: String, default: '' },
    iconSize: { type: String, default: '98px' },
  },
  setup(props, { slots }) {
    return () => (
      <div class={dataImageCardClass}>
        {slots.icon ? (
          <div class="icon-slot" style={{ width: props.iconSize, height: props.iconSize }}>
            {slots.icon!()}
          </div>
        ) : props.icon ? (
          <img class="icon" style={{ width: props.iconSize, height: props.iconSize }} src={props.icon} alt="" />
        ) : null}
        <div class="content">
          {props.dataList.length ? (
            props.dataList.map((item, index) => (
              <div class="item" key={index}>
                <div class="label">{item.label}</div>
                <div class="value">{item.value || '--'}</div>
              </div>
            ))
          ) : (
            <div class="empty">暂无数据</div>
          )}
        </div>
      </div>
    );
  },
});
