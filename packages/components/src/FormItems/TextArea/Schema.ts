import { formItemNameAttr } from '../formItemName';

export default {
  attrs: [
    { type: 'Title', label: '标签配置', key: 'formItem' },
    { type: 'Input', label: '标题', name: ['formItem', 'label'], props: { placeholder: '请输入文本标题' } },
    formItemNameAttr(),
    { type: 'Title', label: '基础配置', key: 'basic' },
    { type: 'InputNumber', label: '行数', name: 'rows', props: { placeholder: '3', min: 1 } },
    { type: 'InputNumber', label: '最大字数', name: 'maxlength', props: { min: 0 } },
    { type: 'Switch', label: '显示字数', name: 'showWordLimit' },
    { type: 'Switch', label: '可清空', name: 'clearable' },
    { type: 'Input', label: '占位符', name: 'placeholder', props: { placeholder: '请输入' } },
    { type: 'Switch', label: '自适应高度', name: 'autosize' },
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
    {
      type: 'Select',
      label: '缩放方向',
      name: 'resize',
      props: {
        options: [
          { label: '双向', value: 'both' },
          { label: '水平', value: 'horizontal' },
          { label: '垂直', value: 'vertical' },
          { label: '禁止', value: 'none' },
        ],
      },
    },
    { type: 'Switch', label: '只读', name: 'readonly' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
  ],
  config: {
    props: {
      formItem: { label: '多行文本' },
      rows: 3,
      placeholder: '请输入',
      clearable: false,
      autosize: false,
      showWordLimit: false,
      resize: 'vertical',
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
