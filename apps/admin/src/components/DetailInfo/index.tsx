import { defineComponent } from 'vue';
import type { PropType, VNodeChild } from 'vue';
import CopyIcon from '~icons/lucide/copy';
import { Button } from '@free-code/ui';
import {
  copyIconButtonClass,
  detailInfoGridClass,
  detailInfoItemClass,
  detailInfoLabelClass,
  detailInfoValueClass,
  detailMonoValueClass,
  detailStatClass,
  detailStatGridClass,
  detailStatLabelClass,
  detailStatValueClass,
} from '@/style/detail-layout';

export interface DetailInfoItem {
  label: string;
  value?: VNodeChild;
  /** 值被 truncate 时补一个原生 title 供查看全文 */
  title?: string;
}

/** 详情页的「标签 + 值」栅格；值可传字符串或节点（标签、链接、复制块） */
export const DetailInfoGrid = defineComponent({
  name: 'DetailInfoGrid',
  props: {
    items: { type: Array as PropType<DetailInfoItem[]>, required: true },
  },
  setup(props) {
    return () => (
      <div class={detailInfoGridClass}>
        {props.items.map((item) => (
          <div key={item.label} class={detailInfoItemClass}>
            <span class={detailInfoLabelClass}>{item.label}</span>
            <div class={detailInfoValueClass} title={item.title}>
              {item.value}
            </div>
          </div>
        ))}
      </div>
    );
  },
});

/** 概览顶部的统计块 */
export const DetailStatGrid = defineComponent({
  name: 'DetailStatGrid',
  props: {
    items: { type: Array as PropType<DetailInfoItem[]>, required: true },
  },
  setup(props) {
    return () => (
      <div class={detailStatGridClass}>
        {props.items.map((item) => (
          <div key={item.label} class={detailStatClass}>
            <span class={detailStatLabelClass}>{item.label}</span>
            <span class={detailStatValueClass} title={typeof item.value === 'string' ? item.value : undefined}>
              {item.value}
            </span>
          </div>
        ))}
      </div>
    );
  },
});

/** 长 ID / 哈希 + 复制按钮；复制成功提示由调用方决定 */
export const DetailCopyValue = defineComponent({
  name: 'DetailCopyValue',
  props: {
    value: { type: [String, Number] as PropType<string | number | null>, default: '' },
    copyTitle: { type: String, default: '复制' },
  },
  emits: ['copy'],
  setup(props, { emit }) {
    return () => {
      const text = props.value == null ? '' : String(props.value);
      return (
        <span class="inline-flex max-w-full min-w-0 items-center gap-1">
          <span class={detailMonoValueClass} title={text}>
            {text || '—'}
          </span>
          {text ? (
            <Button link class={copyIconButtonClass} title={props.copyTitle} onClick={() => emit('copy', text)}>
              <CopyIcon />
            </Button>
          ) : null}
        </span>
      );
    };
  },
});
