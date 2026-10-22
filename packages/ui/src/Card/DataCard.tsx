import { defineComponent, type PropType } from 'vue';
import { css } from '@emotion/css';

/** 数据项：label 名称 + value 数值 */
export interface DataCardItem {
  label: string;
  value: string | number;
}

const dataCardClass = css({
  display: 'inline-flex',
  flexDirection: 'column',
  gap: '20px',
  padding: '20px',
  background: 'var(--background-color-white)',
  borderRadius: 'var(--border-radius-lg)',
  border: '1px solid var(--border-color)',
  '.empty': {
    fontSize: '12px',
    lineHeight: '18px',
    color: 'var(--foreground-color-disabled)',
  },
  '.item': {
    marginTop: 'auto',
    marginBottom: 'auto',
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
});

/** 纵向数据卡片：一列 label/value 数据项 */
export const DataCard = defineComponent({
  name: 'DataCard',
  props: {
    dataList: {
      type: Array as PropType<DataCardItem[]>,
      default: () => [],
    },
  },
  setup(props) {
    return () => (
      <div class={dataCardClass}>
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
    );
  },
});
