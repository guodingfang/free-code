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
    { type: 'Input', label: '开始占位符', name: 'startPlaceholder', props: { placeholder: '开始时间' } },
    { type: 'Input', label: '结束占位符', name: 'endPlaceholder', props: { placeholder: '结束时间' } },
    { type: 'Input', label: '显示格式', name: 'format', props: { placeholder: 'HH:mm:ss' } },
    { type: 'Input', label: '值格式', name: 'valueFormat', props: { placeholder: 'HH:mm:ss' } },
    { type: 'Switch', label: '可编辑', name: 'editable' },
    { type: 'Switch', label: '可清空', name: 'clearable' },
    { type: 'Switch', label: '只读', name: 'readonly' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '时间范围' },
      size: '',
      startPlaceholder: '开始时间',
      endPlaceholder: '结束时间',
      format: 'HH:mm:ss',
      editable: true,
      clearable: true,
      readonly: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
