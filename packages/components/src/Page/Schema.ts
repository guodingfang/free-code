export default {
  attrs: [
    {
      key: 'PageSet',
      type: 'Title',
      label: '页面配置',
    },
    {
      key: 'PageName',
      type: 'ColorPicker',
      label: '主题色',
      name: ['theme'],
    },
  ],
  config: {
    props: {
      theme: '#1677ff',
    },
    style: {
      color: '#000',
      backgroundColor: 'var(--background-color)',
      padding: '20px',
    },
    scopeCss: '',
    scopeStyle: {
      color: '#000',
      backgroundColor: 'var(--background-color)',
      padding: '20px',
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
