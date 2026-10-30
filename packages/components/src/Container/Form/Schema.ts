export default {
  attrs: [
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'Switch',
      label: '隐藏必填星号',
      name: 'hideRequiredAsterisk',
    },
    {
      type: 'Switch',
      label: '禁用',
      name: 'disabled',
    },
    {
      type: 'Select',
      label: '标签位置',
      name: 'labelPosition',
      props: {
        options: [
          { label: '右对齐', value: 'right' },
          { label: '左对齐', value: 'left' },
          { label: '顶部', value: 'top' },
        ],
      },
    },
    {
      type: 'Input',
      label: '标签宽度',
      name: 'labelWidth',
      props: {
        placeholder: '如 120px / auto',
      },
    },
    {
      type: 'Input',
      label: '标签后缀',
      name: 'labelSuffix',
      props: {
        placeholder: '如 ：',
      },
    },
    {
      type: 'Select',
      label: '表单尺寸',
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
      type: 'Title',
      label: '布局',
      key: 'FormLayout',
    },
    {
      type: 'Switch',
      label: '行内布局',
      name: 'inline',
    },
    {
      type: 'Title',
      label: '校验反馈',
      key: 'validate',
    },
    {
      type: 'Switch',
      label: '报错滚动',
      name: 'scrollToError',
    },
    {
      type: 'Switch',
      label: '行内消息',
      name: 'inlineMessage',
    },
    {
      type: 'Switch',
      label: '状态图标',
      name: 'statusIcon',
    },
    {
      type: 'Switch',
      label: '规则变化校验',
      name: 'validateOnRuleChange',
    },
  ],
  config: {
    props: {
      labelPosition: 'right',
      validateOnRuleChange: true,
    },
    // 组件样式
    style: {
      padding: '20px 10px',
      backgroundColor: 'var(--background-color)',
    },
    events: [],
    api: {},
  },
  // 组件事件
  events: [
    {
      value: 'onReset',
      name: '重置事件',
    },
    {
      value: 'onChange',
      name: '表单变化事件',
    },
    {
      value: 'onFinish',
      name: '表单提交事件',
    },
  ],
  methods: [
    {
      name: 'reset',
      title: '表单重置',
    },
    {
      name: 'submit',
      title: '表单提交',
    },
    {
      name: 'validate',
      title: '表单校验',
    },
    {
      name: 'init',
      title: '表单初始化',
    },
    {
      name: 'getFormData',
      title: '获取表单数据',
    },
  ],
};
