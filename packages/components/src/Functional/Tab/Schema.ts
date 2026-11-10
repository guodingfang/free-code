export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Input',
      label: '选项卡标题',
      name: 'label',
    },
    {
      type: 'Input',
      label: 'Value标识符',
      name: 'name',
    },
    {
      type: 'Switch',
      label: '是否禁用',
      name: 'disabled',
    },
    {
      type: 'Switch',
      label: '是否可关闭',
      name: 'closable',
    },
    {
      type: 'Switch',
      label: '是否延迟渲染',
      name: 'lazy',
    },
  ],
  config: {
    props: {
      label: '',
      name: '',
      disabled: false,
      closable: false,
      lazy: false,
    },
    style: { boxSizing: 'border-box', padding: 'var(--spacing-lg)' },
  },
};
