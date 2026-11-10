import { surfaceStyle } from '../../defaults/style';

export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '页签配置',
    },
    {
      type: 'function',
      key: 'tabSetting',
      rendererName: 'TabSetting',
    },
    {
      type: 'Title',
      label: '基础配置',
    },
    {
      type: 'Select',
      label: '风格类型',
      name: 'type',
      props: {
        options: [
          { value: '', label: '常规' },
          { value: 'card', label: '卡片' },
          { value: 'border-card', label: '带边框卡片' },
        ],
      },
    },
    {
      type: 'Select',
      label: '指示条样式',
      name: 'indicatorStyle',
      props: {
        options: [
          { value: 'default', label: '默认（不增强）' },
          { value: 'gradient', label: '渐变' },
          { value: 'line', label: '线条' },
          { value: 'none', label: '隐藏' },
        ],
      },
      help: '默认沿用 Element Plus 原始指示条；选择其余项才启用主题色渐变 / 细线皮肤。',
    },
    {
      type: 'Select',
      label: '页签位置',
      name: 'tabPosition',
      props: {
        options: [
          { value: 'top', label: '上' },
          { value: 'right', label: '右' },
          { value: 'bottom', label: '下' },
          { value: 'left', label: '左' },
        ],
      },
    },
    {
      type: 'Input',
      label: '初始值',
      name: 'defaultActiveKey',
    },
    {
      type: 'Switch',
      label: '是否自撑开',
      name: 'stretch',
    },
  ],
  config: {
    props: {
      type: '',
      indicatorStyle: 'default',
      tabPosition: 'top',
      defaultActiveKey: 'active1',
      stretch: false,
    },
    style: surfaceStyle(),
  },
};
