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
    { type: 'InputNumber', label: '最小值', name: 'min', props: { placeholder: '0' } },
    { type: 'InputNumber', label: '最大值', name: 'max', props: { placeholder: '100' } },
    { type: 'InputNumber', label: '步长', name: 'step', props: { placeholder: '1' } },
    { type: 'Switch', label: '范围选择', name: 'range' },
    { type: 'Switch', label: '显示间断点', name: 'showStops' },
    { type: 'Switch', label: '显示提示', name: 'showTooltip' },
    { type: 'Switch', label: '显示输入框', name: 'showInput' },
    { type: 'Switch', label: '竖向', name: 'vertical' },
    { type: 'Input', label: '高度', name: 'height', props: { placeholder: 'auto' } },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '滑动条' },
      size: '',
      min: 0,
      max: 100,
      step: 1,
      range: false,
      showStops: false,
      showTooltip: true,
      showInput: false,
      vertical: false,
      height: '',
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
