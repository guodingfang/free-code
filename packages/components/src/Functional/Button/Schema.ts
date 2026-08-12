export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '按钮文本', name: 'label', props: { placeholder: '按钮' } },
    {
      type: 'Select',
      label: '类型',
      name: 'type',
      props: {
        options: [
          { value: '', label: '默认' },
          { value: 'primary', label: '主要' },
          { value: 'success', label: '成功' },
          { value: 'warning', label: '警告' },
          { value: 'danger', label: '危险' },
          { value: 'info', label: '信息' },
        ],
      },
    },
    {
      type: 'Select',
      label: '尺寸',
      name: 'size',
      props: {
        options: [
          { value: '', label: '默认' },
          { value: 'small', label: '小' },
          { value: 'large', label: '大' },
        ],
      },
    },
    {
      type: 'Select',
      label: '原生类型',
      name: 'nativeType',
      props: {
        options: [
          { value: 'button', label: '按钮' },
          { value: 'submit', label: '提交' },
          { value: 'reset', label: '重置' },
        ],
      },
    },
    { type: 'Switch', label: '朴素', name: 'plain' },
    { type: 'Switch', label: '文字按钮', name: 'text' },
    { type: 'Switch', label: '链接按钮', name: 'link' },
    { type: 'Switch', label: '圆角', name: 'round' },
    { type: 'Switch', label: '圆形', name: 'circle' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
    { type: 'Switch', label: '加载中', name: 'loading' },
  ],
  config: {
    props: {
      label: '按钮',
      type: '',
      size: '',
      nativeType: 'button',
      plain: false,
      text: false,
      link: false,
      round: false,
      circle: false,
      disabled: false,
      loading: false,
    },
    style: { backgroundColor: 'var(--background-color)' },
  },
  events: [{ value: 'onClick', name: '点击事件' }],
};
