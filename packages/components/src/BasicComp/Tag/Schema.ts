export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Select',
      label: '类型',
      name: 'type',
      props: {
        options: [
          { label: 'primary', value: 'primary' },
          { label: 'success', value: 'success' },
          { label: 'info', value: 'info' },
          { label: 'warning', value: 'warning' },
          { label: 'danger', value: 'danger' },
        ],
      },
    },
    {
      type: 'Switch',
      label: '可关闭',
      name: 'closable',
    },
    {
      type: 'Switch',
      label: '禁用过渡动画',
      name: 'disableTransitions',
    },
    {
      type: 'Switch',
      label: '描边高亮',
      name: 'hit',
    },
    {
      type: 'Input',
      label: '颜色',
      name: 'color',
      props: { placeholder: '自定义背景色，如 #409EFF（留空用主题色）' },
    },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { label: '默认', value: '' },
          { label: 'large', value: 'large' },
          { label: 'default', value: 'default' },
          { label: 'small', value: 'small' },
        ],
      },
    },
    {
      type: 'Select',
      label: '主题',
      name: 'effect',
      props: {
        options: [
          { label: 'dark', value: 'dark' },
          { label: 'light', value: 'light' },
          { label: 'plain', value: 'plain' },
        ],
      },
    },
    {
      type: 'Switch',
      label: '圆角',
      name: 'round',
    },
    {
      type: 'TextArea',
      label: '内容',
      name: 'content',
      props: { placeholder: '组件默认插槽里的文本内容' },
    },
  ],
  config: {
    props: {
      type: 'primary',
      closable: false,
      disableTransitions: false,
      hit: false,
      color: '',
      size: '',
      effect: 'light',
      round: false,
      content: '标签',
    },
    style: {
      backgroundColor: 'var(--background-color)',
    },
  },
};
