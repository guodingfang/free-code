import { formItemNameAttr } from '../formItemName';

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
    formItemNameAttr(),
    {
      type: 'Title',
      label: '基础配置',
      key: 'basic',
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
      type: 'InputNumber',
      label: '最小值',
      name: ['formWrap', 'min'],
      props: { placeholder: '不限' },
    },
    {
      type: 'InputNumber',
      label: '最大值',
      name: ['formWrap', 'max'],
      props: { placeholder: '不限' },
    },
    {
      type: 'InputNumber',
      label: '步长',
      name: ['formWrap', 'step'],
      props: { placeholder: '1' },
    },
    {
      type: 'InputNumber',
      label: '小数位',
      name: ['formWrap', 'precision'],
      props: { min: 0, placeholder: '0' },
    },
    {
      type: 'Input',
      label: '占位符',
      name: ['formWrap', 'placeholder'],
      props: {
        placeholder: '请输入',
      },
    },
    {
      type: 'Switch',
      label: '控制按钮',
      name: ['formWrap', 'controls'],
    },
    {
      type: 'Select',
      label: '按钮位置',
      name: ['formWrap', 'controlsPosition'],
      props: {
        options: [
          { label: '两侧', value: '' },
          { label: '右侧', value: 'right' },
        ],
      },
      help: '仅「控制按钮」开启时生效。',
    },
    {
      type: 'Switch',
      label: '只读',
      name: ['formWrap', 'readonly'],
    },
    {
      type: 'Switch',
      label: '禁用',
      name: ['formWrap', 'disabled'],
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
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
