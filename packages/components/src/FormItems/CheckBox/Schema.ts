import { formItemNameAttr } from '../formItemName';

export default {
  attrs: [
    { type: 'Title', label: '标签配置', key: 'formItem' },
    { type: 'Input', label: '标题', name: ['formItem', 'label'], props: { placeholder: '请输入文本标题' } },
    formItemNameAttr(),
    { type: 'Title', label: '基础配置', key: 'basic' },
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
    { type: 'InputNumber', label: '最少选', name: 'min', props: { min: 0 } },
    { type: 'InputNumber', label: '最多选', name: 'max', props: { min: 0 } },
    { type: 'Switch', label: '带边框', name: 'border' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
    { type: 'function', key: 'optionsEditor', rendererName: 'OptionsEditor' },
  ],
  config: {
    props: {
      formItem: { label: '多选框' },
      options: [
        { label: '选项1', value: '1' },
        { label: '选项2', value: '2' },
      ],
      size: '',
      border: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
