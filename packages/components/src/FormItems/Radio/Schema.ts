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
    { type: 'ColorPicker', label: '选中色', name: 'textColor' },
    { type: 'ColorPicker', label: '填充色', name: 'fill' },
    { type: 'Switch', label: '按钮形式', name: 'button', help: '开启后选项以按钮组形式展示（el-radio-button）' },
    { type: 'Switch', label: '禁用', name: 'disabled' },
    { type: 'function', key: 'optionsEditor', rendererName: 'OptionsEditor' },
  ],
  config: {
    props: {
      formItem: { label: '单选框' },
      options: [
        { label: '选项1', value: '1' },
        { label: '选项2', value: '2' },
      ],
      size: '',
      button: false,
      disabled: false,
    },
    style: {
      width: '250px',
    },
  },
  events: [{ value: 'onChange', name: '值变更事件' }],
};
