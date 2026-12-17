export default {
  attrs: [
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'Input', label: '按钮文本', name: 'label', props: { placeholder: '按钮' } },
    {
      type: 'Input',
      label: '图标',
      name: 'icon',
      material: 'icon',
      props: { placeholder: '如 el-icon:ArrowLeft 或物料图标地址' },
      help: '留空不显示；文本也留空时只渲染图标。',
    },
    {
      type: 'InputNumber',
      label: '图标尺寸',
      name: 'iconSize',
      props: { min: 8, max: 64, step: 1, placeholder: '默认 18' },
    },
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
    { type: 'Switch', label: '链接按钮', name: 'link' },
    { type: 'Switch', label: '圆角', name: 'round' },
    { type: 'Switch', label: '圆形', name: 'circle' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
    { type: 'Switch', label: '加载中', name: 'loading' },
  ],
  config: {
    props: {
      label: '按钮',
      icon: '',
      iconSize: '',
      type: '',
      size: '',
      nativeType: 'button',
      plain: false,
      link: false,
      round: false,
      circle: false,
      disabled: false,
      loading: false,
    },
    style: {},
  },
  events: [{ value: 'onClick', name: '点击事件' }],
};
