import { getTokenOptions } from '@free-code/ui';

/** 颜色类 Token 选项（排除效果分组：效果 token 只在效果面板消费） */
export const COLOR_TOKEN_OPTIONS = [
  ...getTokenOptions({ types: ['color'], excludeGroups: ['effect'] }).map((option) => ({
    label: option.label,
    value: option.value,
  })),
  { label: '自定义颜色', value: '__custom__' },
];

/** 字重 Token 选项 */
export const FONT_WEIGHT_OPTIONS = getTokenOptions({ types: ['select'], excludeGroups: ['effect', 'motion'] }).map(
  (option) => ({ label: option.label, value: option.value }),
);
