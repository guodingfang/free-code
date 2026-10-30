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
      type: 'Input',
      label: '占位符',
      name: ['formWrap', 'placeholder'],
      props: {
        placeholder: '请输入占位文本',
      },
    },
    {
      type: 'InputNumber',
      label: '最大字数',
      name: ['formWrap', 'maxlength'],
      props: { min: 0 },
    },
    {
      type: 'Switch',
      label: '显示字数',
      name: ['formWrap', 'showWordLimit'],
    },
    {
      type: 'Switch',
      label: '可清空',
      name: ['formWrap', 'clearable'],
    },
    {
      type: 'Switch',
      label: '密码框',
      name: ['formWrap', 'showPassword'],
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
        label: '输入框',
      },
      formWrap: {
        placeholder: '请输入',
        clearable: false,
        showPassword: false,
        readonly: false,
        disabled: false,
        showWordLimit: false,
        size: '',
      },
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
