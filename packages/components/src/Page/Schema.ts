export default {
  attrs: [
    {
      key: 'PageSet',
      type: 'Title',
      label: '页面配置',
    },
    {
      key: 'PageHeader',
      type: 'Switch',
      label: '显示头部插槽',
      name: ['showSlotHeader'],
      help: '关闭后页面上方拖入的头部插槽内容不渲染。',
    },
  ],
  config: {
    props: {
      showSlotHeader: true,
    },
    style: {
      color: 'var(--foreground-color)',
      backgroundColor: 'var(--background-color)',
      padding: 'var(--spacing-lg)',
    },
    scopeCss: '',
    scopeStyle: {
      color: 'var(--foreground-color)',
      backgroundColor: 'var(--background-color)',
      padding: 'var(--spacing-lg)',
    },
    events: [],
    api: {
      sourceType: 'json',
      id: '',
      source: {},
      sourceField: '',
    },
  },
  events: [
    {
      value: 'onLoad',
      name: '初始化事件',
    },
  ],
  slots: [
    {
      name: 'header',
      label: '头部',
      placeholder: '拖入组件到头部',
    },
  ],
};
