/**
 * 组件配置和属性值
 */
export default {
  // 组件属性配置JSON
  attrs: [
    {
      type: 'Title',
      label: '标签配置',
      key: 'formItem',
    },
    {
      type: 'Input',
      label: '标题',
      name: ['formItem', 'label'],
      props: {
        placeholder: '请输入文本标题',
      },
    },
    {
      type: 'Input',
      label: '字段',
      name: ['formItem', 'name'],
      props: {
        placeholder: '请输入提交字段',
      },
    },
    {
      type: 'Select',
      label: '尺寸',
      name: ['formWrap', 'size'],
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
      label: '基础配置',
      key: 'basic',
    },
    {
      type: 'InputNumber',
      label: '最小值',
      name: 'min',
      props: { placeholder: '不限' },
    },
    {
      type: 'InputNumber',
      label: '最大值',
      name: 'max',
      props: { placeholder: '不限' },
    },
    {
      type: 'InputNumber',
      label: '步长',
      name: 'step',
      props: { placeholder: '1' },
    },
    {
      type: 'InputNumber',
      label: '小数位',
      name: 'precision',
      props: { min: 0, placeholder: '0' },
    },
    {
      type: 'Input',
      label: '占位符',
      name: 'placeholder',
      props: {
        placeholder: '请输入',
      },
    },
    {
      type: 'Switch',
      label: '控制按钮',
      name: 'controls',
    },
    {
      type: 'Switch',
      label: '只读',
      name: 'readonly',
    },
    {
      type: 'Switch',
      label: '禁用',
      name: 'disabled',
    },
  ],
  config: {
    props: {
      formItem: {
        label: '数字框',
      },
      formWrap: {
        controls: true,
        controlsPosition: 'right',
        size: '',
        step: 1,
        placeholder: '请输入',
        readonly: false,
        disabled: false,
      },
    },
  },
};
