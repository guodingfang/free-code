import { surfaceStyle } from '../../defaults/style';

export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Input',
      label: '页面地址',
      name: 'url',
      props: { placeholder: 'https://example.com/page' },
      help: '支持表达式，如 {{ variables.pageUrl }}；留空时显示占位。',
    },
    {
      type: 'Input',
      label: '标题',
      name: 'title',
      props: { placeholder: '内嵌页面' },
      help: '用于无障碍描述，不显示在页面上。',
    },
    {
      type: 'Title',
      label: '显示配置',
      key: 'display',
    },
    {
      type: 'InputNumber',
      label: '高度',
      name: 'height',
      props: { min: 40, step: 10, placeholder: '480' },
      help: '单位 px，留空按 480 处理。',
    },
    {
      type: 'Switch',
      label: '显示边框',
      name: 'border',
    },
    {
      type: 'Switch',
      label: '允许全屏',
      name: 'allowFullscreen',
    },
    {
      type: 'Input',
      label: '沙箱策略',
      name: 'sandbox',
      props: { placeholder: 'allow-scripts allow-same-origin' },
      help: '留空不加 sandbox 属性；填写后按空格分隔策略，未声明 allow-same-origin 时内嵌页拿不到父页面存储。',
    },
  ],
  config: {
    props: {
      url: '',
      title: '',
      height: 480,
      border: true,
      allowFullscreen: true,
      sandbox: '',
    },
    style: surfaceStyle(),
    events: [],
  },
  events: [{ value: 'onLoad', name: '加载完成事件' }],
};
