export default {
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
          { label: '主要', value: 'primary' },
          { label: '成功', value: 'success' },
          { label: '信息', value: 'info' },
          { label: '警告', value: 'warning' },
          { label: '危险', value: 'danger' },
        ],
      },
    },
    {
      type: 'Switch',
      label: '可关闭',
      name: 'closable',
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
          { label: '小', value: 'small' },
          { label: '大', value: 'large' },
        ],
      },
    },
    {
      type: 'Select',
      label: '主题',
      name: 'effect',
      props: {
        options: [
          { label: '深色', value: 'dark' },
          { label: '浅色', value: 'light' },
          { label: '朴素', value: 'plain' },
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
