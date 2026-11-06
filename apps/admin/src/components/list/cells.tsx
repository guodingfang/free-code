import { defineComponent, h } from 'vue';
import type { Component, PropType } from 'vue';
import { ElTag } from 'element-plus';
import { splitDateTime } from '@/utils/time';
import {
  cellClampClass,
  cellDateClass,
  cellNumberClass,
  cellNumberUnitClass,
  cellPrimaryClass,
  cellSecondaryClass,
  cellTimeClass,
  mutedClass,
  rowIconClass,
  rowMainClass,
  tagListClass,
} from './styles';

/** 行首标题：图标块 + 主信息 + 次要标识（编码 / ID），长列表里先看图标再认名字 */
export const RowTitle = defineComponent({
  name: 'AdminRowTitle',
  props: {
    icon: { type: [Object, Function] as PropType<Component>, default: undefined },
    iconClass: { type: String, default: '' },
    title: { type: String, default: '' },
    titleClass: { type: String, default: '' },
    subtitle: { type: String, default: '' },
    onTitleClick: { type: Function as PropType<() => void>, default: undefined },
  },
  setup(props, { slots }) {
    return () => (
      <span class={rowMainClass}>
        {props.icon || slots.icon ? (
          <span class={[rowIconClass, props.iconClass]}>{slots.icon?.() ?? h(props.icon!, { class: 'size-3.5' })}</span>
        ) : null}
        <span class="block min-w-0">
          {props.onTitleClick ? (
            // 行本身也可能绑定点击（打开详情），这里必须阻止冒泡，否则一次点击触发两次
            <span
              class={[cellPrimaryClass, 'cursor-pointer transition-colors hover:text-primary', props.titleClass]}
              title={props.title}
              onClick={(event: MouseEvent) => {
                event.stopPropagation();
                props.onTitleClick?.();
              }}
            >
              {props.title}
            </span>
          ) : (
            <span class={[cellPrimaryClass, props.titleClass]} title={props.title}>
              {props.title}
            </span>
          )}
          {props.subtitle ? (
            <span class={cellSecondaryClass} title={props.subtitle}>
              {props.subtitle}
            </span>
          ) : null}
        </span>
      </span>
    );
  },
});

/** 日期与时间分两行：比一整串「2026-11-04 16:08:35」更容易扫读 */
export const DateTimeText = defineComponent({
  name: 'AdminDateTimeText',
  props: {
    value: { type: String, default: '' },
  },
  setup(props) {
    return () => {
      const { date, time } = splitDateTime(props.value);
      return (
        <span>
          <span class={cellDateClass}>{date}</span>
          {time ? <span class={cellTimeClass}>{time}</span> : null}
        </span>
      );
    };
  },
});

/** 两行截断的说明文字，空值落成弱化的破折号 */
export const ClampText = defineComponent({
  name: 'AdminClampText',
  props: {
    value: { type: String, default: '' },
    fallback: { type: String, default: '—' },
  },
  setup(props) {
    return () => (
      <span class={props.value ? cellClampClass : mutedClass} title={props.value || undefined}>
        {props.value || props.fallback}
      </span>
    );
  },
});

/** 纯文本单元格（负责人、操作人、计算方式这类短字段） */
export const PlainText = defineComponent({
  name: 'AdminPlainText',
  props: {
    value: { type: [String, Number] as PropType<string | number>, default: '' },
  },
  setup(props) {
    return () => <span class="text-[12px] text-foreground">{props.value || '—'}</span>;
  },
});

export const MutedText = defineComponent({
  name: 'AdminMutedText',
  props: {
    value: { type: [String, Number] as PropType<string | number>, default: '' },
    fallback: { type: String, default: '—' },
  },
  setup(props) {
    return () => <span class={mutedClass}>{props.value || props.fallback}</span>;
  },
});

/** 数值 + 单位（5 项 / 8 个），数字加粗、单位弱化 */
export const CountText = defineComponent({
  name: 'AdminCountText',
  props: {
    value: { type: Number, default: 0 },
    unit: { type: String, default: '' },
  },
  setup(props) {
    return () => (
      <span class={cellNumberClass}>
        {props.value}
        {props.unit ? <span class={cellNumberUnitClass}>{props.unit}</span> : null}
      </span>
    );
  },
});

/** 无边框小胶囊：分组、对象类型、阶段这类弱信息 */
export const ChipText = defineComponent({
  name: 'AdminChipText',
  props: {
    value: { type: [String, Number] as PropType<string | number>, default: '' },
    mono: { type: Boolean, default: false },
  },
  setup(props) {
    return () =>
      props.value ? (
        <span
          class={[
            'inline-flex items-center rounded-base bg-background-subtle px-1.5 py-px text-[11px] leading-4 text-foreground-secondary',
            props.mono ? 'font-mono' : '',
          ]}
        >
          {props.value}
        </span>
      ) : (
        <span class={mutedClass}>—</span>
      );
  },
});

/**
 * 多值标签组（模块归属、角色、维度）：空值可按页渲染成 info 标签或弱化文本；
 * `max` 用于窄列，超出部分折成「+N」，完整内容交给行详情。
 */
export const TagList = defineComponent({
  name: 'AdminTagList',
  props: {
    values: { type: Array as PropType<string[]>, default: () => [] },
    type: { type: String as PropType<'primary' | 'info' | 'success' | 'warning' | 'danger'>, default: 'primary' },
    max: { type: Number, default: 0 },
    /** 空值时渲染的 info 标签文案，如「全局」 */
    emptyTag: { type: String, default: '' },
    /** 空值时渲染的弱化文本，如「未分配」 */
    emptyText: { type: String, default: '' },
  },
  setup(props) {
    return () => {
      if (!props.values.length) {
        return props.emptyTag ? (
          <ElTag size="small" type="info">
            {props.emptyTag}
          </ElTag>
        ) : (
          <MutedText value={props.emptyText} />
        );
      }
      const visible = props.max > 0 ? props.values.slice(0, props.max) : props.values;
      const rest = props.values.length - visible.length;
      return (
        <span class={tagListClass}>
          {visible.map((value) => (
            <ElTag key={value} size="small" type={props.type}>
              {value}
            </ElTag>
          ))}
          {rest > 0 ? <span class="text-[11px] text-foreground-secondary">+{rest}</span> : null}
        </span>
      );
    };
  },
});

/** 状态标签：字典里没登记的值原样显示，避免后端新增枚举直接变空白 */
export const StatusTag = defineComponent({
  name: 'AdminStatusTag',
  props: {
    value: { type: [String, Number] as PropType<string | number>, default: '' },
    labels: { type: Object as PropType<Record<string, string>>, default: () => ({}) },
    types: { type: Object as PropType<Record<string, any>>, default: () => ({}) },
  },
  setup(props) {
    return () => (
      <ElTag size="small" type={props.types[props.value] || 'info'}>
        {props.labels[props.value] || props.value}
      </ElTag>
    );
  },
});
