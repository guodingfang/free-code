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
      label: '入口地址',
      name: 'entry',
      props: { placeholder: 'https://example.com/sub-app/' },
      help: '子应用入口 HTML 地址，需允许跨域；留空时显示占位。',
    },
    {
      type: 'Input',
      label: '应用名',
      name: 'name',
      props: { placeholder: '默认按组件 ID 生成' },
      help: '同一页面挂多个相同子应用时用于区分实例。',
    },
    {
      type: 'TextArea',
      label: 'props',
      name: 'props',
      props: { rows: 4, placeholder: '{"token":"xxx"}' },
      help: '传给子应用 mount(props) 的 JSON 对象；解析失败时跳过挂载并提示。',
    },
    {
      type: 'Title',
      label: '沙箱',
      key: 'sandbox',
    },
    {
      type: 'Switch',
      label: '启用沙箱',
      name: 'sandbox',
      help: '关闭后子应用与主应用共享 window，全局变量和事件会互相污染。',
    },
    {
      type: 'Switch',
      label: '样式隔离',
      name: 'experimentalStyleIsolation',
      help: '给子应用样式加作用域前缀，避免与主应用互相覆盖；子应用内弹层可能受影响。仅沙箱开启时生效。',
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
      help: '容器最小高度（px），留空按 480 处理。',
    },
    {
      type: 'Switch',
      label: '显示边框',
      name: 'border',
    },
  ],
  config: {
    props: {
      entry: '',
      name: '',
      props: '',
      sandbox: true,
      experimentalStyleIsolation: false,
      height: 480,
      border: true,
    },
    style: surfaceStyle(),
    events: [],
  },
  events: [
    { value: 'onReady', name: '加载完成事件' },
    { value: 'onError', name: '加载失败事件' },
  ],
};
